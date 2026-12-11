import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { z } from 'zod';
import { supabaseAdmin as db } from '@/integrations/supabase/client.server';
import { parseFlutterwaveResponse, paymentConfirmation, type FlutterwaveVerification, type RecordedPayment } from './payments.server';

const TEST_REFERENCE = 'DC-TEST-VERIFY-ONLY';
const recorded: RecordedPayment = { reference: TEST_REFERENCE, amountNgn: 500, currency: 'NGN' };

describe('Flutterwave response validation', () => {
  const dataSchema = z.object({ link: z.string() });

  it('returns validated data from a successful response', () => {
    expect(parseFlutterwaveResponse({ status: 'success', data: { link: 'https://checkout.flutterwave.com/test' } }, dataSchema))
      .toEqual({ link: 'https://checkout.flutterwave.com/test' });
  });

  it('rejects an invalid response envelope', () => {
    expect(() => parseFlutterwaveResponse({ status: 200, data: { link: 'test' } }, dataSchema)).toThrow();
  });

  it('rejects provider failures before accepting data', () => {
    expect(() => parseFlutterwaveResponse({ status: 'error', message: 'Payment rejected', data: { link: 'test' } }, dataSchema))
      .toThrow('Flutterwave rejected request: Payment rejected');
  });

  it('rejects successful responses with invalid data', () => {
    expect(() => parseFlutterwaveResponse({ status: 'success', data: { link: 123 } }, dataSchema)).toThrow();
  });

  it('rejects successful responses with missing data', () => {
    expect(() => parseFlutterwaveResponse({ status: 'success' }, dataSchema)).toThrow();
  });
});

describe('Dot Connector payment confirmation rules', () => {
  it('confirms only a Flutterwave success that matches the recorded reference and amount', () => {
    const verified: FlutterwaveVerification = { status: 'successful', amount: 500, currency: 'NGN', tx_ref: TEST_REFERENCE };
    expect(paymentConfirmation(verified, recorded)).toBe('successful');
  });

  it('does not confirm when the amount paid differs from the recorded amount', () => {
    const verified: FlutterwaveVerification = { status: 'successful', amount: 501, currency: 'NGN', tx_ref: TEST_REFERENCE };
    expect(paymentConfirmation(verified, recorded)).toBe('pending');
  });

  it('does not confirm when the reference differs', () => {
    const verified: FlutterwaveVerification = { status: 'successful', amount: 500, currency: 'NGN', tx_ref: 'DC-SOMEONE-ELSE' };
    expect(paymentConfirmation(verified, recorded)).toBe('pending');
  });

  it('reports a payment Flutterwave has not finished', () => {
    expect(paymentConfirmation({ status: 'pending' }, recorded)).toBe('pending');
  });

  it('reports a payment Flutterwave says failed', () => {
    expect(paymentConfirmation({ status: 'failed' }, recorded)).toBe('failed');
  });
});

describe('Dot Connector voucher delivery gate', () => {
  let packageId = '';

  beforeAll(async () => {
    const { data: pkg, error: pkgError } = await db.from('internet_packages').select('id').eq('active', true).limit(1).maybeSingle();
    if (pkgError) throw pkgError;
    if (!pkg) throw new Error('No active package found for the delivery test.');
    packageId = pkg.id;
    const { error: customerError } = await db.from('bot_customers').upsert({ chat_id: 7075288496 });
    if (customerError) throw customerError;
    const { error: insertError } = await db.from('payment_transactions').insert({
      reference: TEST_REFERENCE, chat_id: 7075288496, package_id: packageId, amount_ngn: 500, currency: 'NGN',
      payment_status: 'pending', fulfillment_status: 'pending',
    });
    if (insertError) throw insertError;
  });

  afterAll(async () => {
    const { error } = await db.from('payment_transactions').delete().eq('reference', TEST_REFERENCE);
    if (error) console.error('Test payment cleanup failed', error);
  });

  it('refuses to issue a voucher while the payment is still unverified', async () => {
    const { error } = await db.from('internet_vouchers').insert({
      code: 'DC-TEST-VOUCHER', chat_id: 7075288496, transaction_reference: TEST_REFERENCE, omada_group_id: 'test-group',
    });
    expect(error).not.toBeNull();
    expect(error?.message).toMatch(/Voucher requires verified payment/);
  });
});
