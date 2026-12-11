import { supabaseAdmin as db } from '@/integrations/supabase/client.server';
import { toCsv, type CsvCell } from './csv';
import { adminKeyboard } from './protocol';
import { sendDocument, sendMessage } from './telegram.server';

const MAX_ROWS = 5000;

function stamp(): string {
  return new Date().toISOString().slice(0, 10);
}

async function sendCsv(chatId: number, filename: string, headers: string[], rows: CsvCell[][]): Promise<void> {
  await sendDocument(chatId, filename, `\uFEFF${toCsv(headers, rows)}`);
}

export async function salesOverview(chatId: number): Promise<void> {
  const [customers, vouchers, payments] = await Promise.all([
    db.from('bot_customers').select('chat_id', { count: 'exact', head: true }),
    db.from('internet_vouchers').select('code', { count: 'exact', head: true }),
    db.from('payment_transactions').select('payment_status,fulfillment_status,amount_ngn').limit(MAX_ROWS),
  ]);
  for (const result of [customers, vouchers, payments]) if (result.error) throw result.error;
  const byStatus = new Map<string, { count: number; total: number }>();
  for (const row of payments.data ?? []) {
    const key = row.payment_status ?? 'unknown';
    const entry = byStatus.get(key) ?? { count: 0, total: 0 };
    entry.count += 1;
    entry.total += row.amount_ngn ?? 0;
    byStatus.set(key, entry);
  }
  const lines = [
    'SALES OVERVIEW',
    `Customers: ${customers.count ?? 0}`,
    `Vouchers issued: ${vouchers.count ?? 0}`,
    `Payment records: ${payments.data?.length ?? 0}`,
  ];
  if (byStatus.size > 0) {
    lines.push('By payment status:');
    for (const [status, entry] of byStatus) lines.push(`  ${status}: ${entry.count} record(s), ₦${entry.total.toLocaleString('en-NG')}`);
  }
  await sendMessage(chatId, lines.join('\n'), adminKeyboard);
}

export async function exportTransactions(chatId: number): Promise<void> {
  const { data, error } = await db.from('payment_transactions')
    .select('reference,chat_id,package_id,amount_ngn,currency,payment_status,fulfillment_status,provider_transaction_id,verified_at,failure_reason,created_at')
    .order('created_at', { ascending: false }).limit(MAX_ROWS);
  if (error) throw error;
  if (!data?.length) { await sendMessage(chatId, 'No payment records yet.', adminKeyboard); return; }
  await sendCsv(chatId, `dot-connector-transactions-${stamp()}.csv`,
    ['Reference', 'Chat ID', 'Package ID', 'Amount (NGN)', 'Currency', 'Payment status', 'Fulfilment status', 'Provider transaction ID', 'Verified at', 'Failure reason', 'Created at'],
    data.map(row => [row.reference, row.chat_id, row.package_id, row.amount_ngn, row.currency, row.payment_status, row.fulfillment_status, row.provider_transaction_id, row.verified_at, row.failure_reason, row.created_at]));
}

export async function exportVouchers(chatId: number): Promise<void> {
  const { data, error } = await db.from('internet_vouchers')
    .select('code,chat_id,transaction_reference,omada_group_id,allocated_bytes,used_bytes,expires_at,status,checked_at,created_at')
    .order('created_at', { ascending: false }).limit(MAX_ROWS);
  if (error) throw error;
  if (!data?.length) { await sendMessage(chatId, 'No voucher records yet.', adminKeyboard); return; }
  await sendCsv(chatId, `dot-connector-vouchers-${stamp()}.csv`,
    ['Code', 'Chat ID', 'Transaction reference', 'Omada group', 'Allocated bytes', 'Used bytes', 'Expires at', 'Status', 'Checked at', 'Created at'],
    data.map(row => [row.code, row.chat_id, row.transaction_reference, row.omada_group_id, row.allocated_bytes, row.used_bytes, row.expires_at, row.status, row.checked_at, row.created_at]));
}

export async function exportCustomers(chatId: number): Promise<void> {
  const { data, error } = await db.from('bot_customers')
    .select('chat_id,username,first_name,state,created_at')
    .order('created_at', { ascending: false }).limit(MAX_ROWS);
  if (error) throw error;
  if (!data?.length) { await sendMessage(chatId, 'No customer records yet.', adminKeyboard); return; }
  await sendCsv(chatId, `dot-connector-customers-${stamp()}.csv`,
    ['Chat ID', 'Username', 'First name', 'State', 'Created at'],
    data.map(row => [row.chat_id, row.username, row.first_name, row.state, row.created_at]));
}

export async function exportNotifications(chatId: number): Promise<void> {
  const { data, error } = await db.from('usage_notifications')
    .select('voucher_code,chat_id,delivery_status,attempts,telegram_message_id,last_error,delivered_at,created_at')
    .order('created_at', { ascending: false }).limit(MAX_ROWS);
  if (error) throw error;
  if (!data?.length) { await sendMessage(chatId, 'No usage alert records yet.', adminKeyboard); return; }
  await sendCsv(chatId, `dot-connector-usage-alerts-${stamp()}.csv`,
    ['Voucher code', 'Chat ID', 'Delivery status', 'Attempts', 'Telegram message ID', 'Last error', 'Delivered at', 'Created at'],
    data.map(row => [row.voucher_code, row.chat_id, row.delivery_status, row.attempts, row.telegram_message_id, row.last_error, row.delivered_at, row.created_at]));
}
