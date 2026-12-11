import { beforeEach, describe, expect, it, vi } from 'vitest';
import { handleUpdate } from './handler.server';

const mocks = vi.hoisted(() => {
  const maybeSingle = vi.fn();
  const eq = vi.fn();
  const select = vi.fn();
  const upsert = vi.fn();
  const from = vi.fn();
  return { maybeSingle, eq, select, upsert, from, sendMessage: vi.fn(), telegram: vi.fn(), startPurchase: vi.fn(), verifyPurchase: vi.fn() };
});

vi.mock('@/integrations/supabase/client.server', () => ({ supabaseAdmin: { from: mocks.from } }));
vi.mock('./telegram.server', () => ({ sendMessage: mocks.sendMessage, telegram: mocks.telegram }));
vi.mock('./payments.server', () => ({ startPurchase: mocks.startPurchase, verifyPurchase: mocks.verifyPurchase }));

describe('Customer live-payment gate', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    const query = { select: mocks.select, eq: mocks.eq, maybeSingle: mocks.maybeSingle, upsert: mocks.upsert };
    mocks.from.mockReturnValue(query);
    mocks.select.mockReturnValue(query);
    mocks.eq.mockReturnValue(query);
    mocks.upsert.mockResolvedValue({ error: null });
    mocks.maybeSingle.mockResolvedValue({ data: { name: '1.5GB', price_ngn: 300 }, error: null });
    mocks.sendMessage.mockResolvedValue(undefined);
    mocks.telegram.mockResolvedValue({});
  });

  it('does not start a payment or create a voucher when a customer selects a package before Omada is verified', async () => {
    await handleUpdate({
      update_id: 1,
      callback_query: {
        id: 'customer-package-test',
        from: { id: 7075288496 },
        data: 'package:test-package',
        message: { message_id: 1, chat: { id: 7075288496, type: 'private' } },
      },
    });

    expect(mocks.from).toHaveBeenCalledWith('internet_packages');
    expect(mocks.eq).toHaveBeenCalledWith('id', 'test-package');
    expect(mocks.startPurchase).not.toHaveBeenCalled();
    expect(mocks.verifyPurchase).not.toHaveBeenCalled();
    expect(mocks.from).not.toHaveBeenCalledWith('payment_transactions');
    expect(mocks.from).not.toHaveBeenCalledWith('internet_vouchers');
  });
});