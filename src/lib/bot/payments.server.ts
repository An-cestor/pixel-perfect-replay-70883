import { supabaseAdmin as db } from '@/integrations/supabase/client.server';
import { z } from 'zod';

const GATEWAY = 'https://connector-gateway.lovable.dev/udc_flutterwave';
const BOT_URL = 'https://t.me/Dot_Connector_bot';

function gatewayKeys(): { apiKey: string; connectionKey: string } {
  const apiKey = process.env['LOVABLE_API_KEY'];
  const connectionKey = process.env['UDC_FLUTTERWAVE_API_KEY'];
  if (!apiKey || !connectionKey) throw new Error('Flutterwave connection is not configured');
  return { apiKey, connectionKey };
}

const responseSchema = z.object({
  status: z.string(),
  message: z.string().optional(),
  data: z.unknown(),
});
const createdPaymentSchema = z.object({
  id: z.union([z.number(), z.string()]).optional(),
  link: z.string().optional(),
  meta: z.object({
    authorization: z.object({ redirect_url: z.string().optional() }).optional(),
  }).optional(),
});
const verificationSchema = z.object({
  status: z.string().optional(),
  amount: z.number().optional(),
  currency: z.string().optional(),
  tx_ref: z.string().optional(),
});

export function parseFlutterwaveResponse<T>(value: unknown, dataSchema: z.ZodType<T>): T {
  const payload = responseSchema.parse(value);
  if (payload.status !== 'success') throw new Error(`Flutterwave rejected request: ${payload.message ?? 'unknown error'}`);
  return dataSchema.parse(payload.data);
}

async function flutterwave<T>(method: 'GET' | 'POST', path: string, dataSchema: z.ZodType<T>, body?: object): Promise<T> {
  const { apiKey, connectionKey } = gatewayKeys();
  const response = await fetch(`${GATEWAY}${path}`, {
    method,
    headers: { Authorization: `Bearer ${apiKey}`, 'X-Connection-Api-Key': connectionKey, 'Content-Type': 'application/json' },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  if (!response.ok) {
    const text = await response.text();
    console.error(`Flutterwave ${method} ${path} failed [${response.status}]: ${text}`);
    throw new Error(`Flutterwave ${method} ${path} failed [${response.status}]: ${text}`);
  }
  const payload: unknown = await response.json();
  return parseFlutterwaveResponse(payload, dataSchema);
}

export type RecordedPayment = { reference: string; amountNgn: number; currency: string };
export type FlutterwaveVerification = z.infer<typeof verificationSchema>;

export function paymentConfirmation(verified: FlutterwaveVerification, recorded: RecordedPayment): 'successful' | 'pending' | 'failed' {
  if (verified.status === 'failed' || verified.status === 'cancelled') return 'failed';
  const matches = verified.tx_ref === recorded.reference
    && verified.amount === recorded.amountNgn
    && (verified.currency ?? recorded.currency) === recorded.currency;
  if (verified.status === 'successful' && matches) return 'successful';
  return 'pending';
}

export type StartedPurchase = { reference: string; paymentUrl: string; amountNgn: number; packageName: string };

export async function startPurchase(chatId: number, packageId: string, email: string): Promise<StartedPurchase> {
  const { data: pkg, error } = await db.from('internet_packages').select('id,name,price_ngn,active').eq('id', packageId).maybeSingle();
  if (error) throw error;
  if (!pkg || pkg.active !== true) throw new Error('This package is unavailable.');
  const reference = `DC-${Date.now()}-${crypto.randomUUID().slice(0, 8)}`;
  const { error: insertError } = await db.from('payment_transactions').insert({
    reference, chat_id: chatId, package_id: pkg.id, amount_ngn: pkg.price_ngn, currency: 'NGN',
    payment_status: 'pending', fulfillment_status: 'pending',
  });
  if (insertError) throw insertError;
  const created = await flutterwave('POST', '/v3/payments', createdPaymentSchema, {
    tx_ref: reference,
    amount: pkg.price_ngn,
    currency: 'NGN',
    redirect_url: BOT_URL,
    customer: { email },
    meta: { chat_id: String(chatId), package_id: pkg.id },
    customizations: { title: 'Dot Connector', description: `${pkg.name} internet package` },
  });
  const paymentUrl = created.link ?? created.meta?.authorization?.redirect_url ?? '';
  const providerTransactionId = created.id === undefined ? null : String(created.id);
  const { error: linkError } = await db.from('payment_transactions')
    .update({
      payment_url: paymentUrl || null,
      provider_transaction_id: providerTransactionId,
      ...(paymentUrl ? {} : { payment_status: 'failed', failure_reason: 'Flutterwave returned no payment link' }),
    })
    .eq('reference', reference);
  if (linkError) throw linkError;
  if (!paymentUrl) throw new Error('Flutterwave did not return a payment link.');
  return { reference, paymentUrl, amountNgn: pkg.price_ngn, packageName: pkg.name };
}

export type Verification = { status: 'successful' | 'pending' | 'failed'; detail: string };

export async function verifyPurchase(reference: string, chatId: number): Promise<Verification> {
  const { data: row, error } = await db.from('payment_transactions')
    .select('reference,chat_id,amount_ngn,currency,payment_status,provider_transaction_id')
    .eq('reference', reference).eq('chat_id', chatId).maybeSingle();
  if (error) throw error;
  if (!row) return { status: 'failed', detail: 'That payment record was not found for this chat.' };
  if (row.payment_status === 'successful') return { status: 'successful', detail: 'This payment is already confirmed.' };
  if (!row.provider_transaction_id) return { status: 'pending', detail: 'No payment has been started for this record yet.' };
  const verified = await flutterwave('GET', `/v3/transactions/${encodeURIComponent(row.provider_transaction_id)}/verify`, verificationSchema);
  const outcome = paymentConfirmation(verified, { reference: row.reference, amountNgn: row.amount_ngn, currency: row.currency });
  if (outcome === 'successful') {
    const { error: updateError } = await db.from('payment_transactions')
      .update({ payment_status: 'successful', verified_at: new Date().toISOString() })
      .eq('reference', reference).eq('payment_status', 'pending');
    if (updateError) throw updateError;
    return { status: 'successful', detail: 'Payment confirmed by Flutterwave.' };
  }
  if (outcome === 'failed') {
    const { error: failError } = await db.from('payment_transactions')
      .update({ payment_status: 'failed', failure_reason: `Flutterwave status: ${verified.status}` })
      .eq('reference', reference).eq('payment_status', 'pending');
    if (failError) throw failError;
    return { status: 'failed', detail: `Flutterwave reports the payment as ${verified.status}.` };
  }
  return { status: 'pending', detail: `Flutterwave reports the payment as ${verified.status ?? 'pending'}.` };
}
