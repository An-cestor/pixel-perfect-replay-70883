import { createHash, timingSafeEqual } from 'node:crypto';
import { z } from 'zod';

const person = z.object({ id: z.number().int().safe(), is_bot: z.boolean().optional(), username: z.string().max(64).optional(), first_name: z.string().max(256).optional() });
const message = z.object({ message_id: z.number().int(), chat: z.object({ id: z.number().int().safe(), type: z.string().max(32) }), from: person.optional(), text: z.string().max(4096).optional() });
export const updateSchema = z.object({ update_id: z.number().int().nonnegative(), message: message.optional(), callback_query: z.object({ id: z.string().max(256), from: person, data: z.string().max(64).optional(), message: message.optional() }).optional() });
export type BotUpdate = z.infer<typeof updateSchema>;
export function webhookSecret(key: string): string {
  return createHash('sha256').update(`telegram-webhook:${key}`).digest('base64url');
}
export function validWebhookSecret(actual: string, expected: string): boolean {
  const left = Buffer.from(actual);
  const right = Buffer.from(expected);
  return left.length === right.length && timingSafeEqual(left, right);
}
export function privateActor(update: BotUpdate): number | null {
  const message = update.callback_query?.message ?? update.message;
  const actor = update.callback_query?.from ?? update.message?.from;
  if (!message || message.chat.type !== 'private' || !actor || actor.is_bot || actor.id !== message.chat.id) return null;
  return actor.id;
}
export const welcomeText = 'Welcome to Dot Connector!\n\n…Connecting you to more.\n\nEnjoy convenient internet access. Purchase your internet package, retrieve your voucher and monitor your data balance directly here.';
export const customerKeyboard = { inline_keyboard: [[{ text: 'Buy Internet', callback_data: 'buy' }, { text: 'Check Data Balance', callback_data: 'balance' }], [{ text: 'My Vouchers', callback_data: 'vouchers' }, { text: 'Customer Support', callback_data: 'support' }]] };
export const adminKeyboard = { inline_keyboard: ['Sales Overview','Transactions','Voucher Management','Customer Records','Package Management','Notification Records','Omada Connection Status'].map((text, index) => [{ text, callback_data: `admin:${index}` }]) };
