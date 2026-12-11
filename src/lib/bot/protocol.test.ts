import { describe, expect, it } from 'vitest';
import { privateActor, validWebhookSecret, webhookSecret, updateSchema } from './protocol';
describe('Telegram security', () => {
  it('rejects an invalid webhook token', () => { expect(validWebhookSecret('wrong', webhookSecret('test-connection'))).toBe(false); });
  it('accepts the correct derived webhook token', () => { const token = webhookSecret('test-connection'); expect(validWebhookSecret(token, webhookSecret('test-connection'))).toBe(true); });
  it('rejects administrator impersonation through a different chat', () => { expect(privateActor({ update_id: 1, message: { message_id: 1, chat: { id: 12, type: 'private' }, from: { id: 99 }, text: '/admin' } })).toBeNull(); });
  it('rejects group-based access to private menus', () => { expect(privateActor({ update_id: 1, message: { message_id: 1, chat: { id: 12, type: 'group' }, from: { id: 12 } } })).toBeNull(); });
  it('accepts a matching private Telegram actor', () => { expect(privateActor({ update_id: 1, message: { message_id: 1, chat: { id: 12, type: 'private' }, from: { id: 12 } } })).toBe(12); });
  it('validates update IDs before processing', () => { expect(updateSchema.safeParse({ update_id: -1 }).success).toBe(false); });
});
