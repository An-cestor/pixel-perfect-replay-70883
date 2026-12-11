import { z } from 'zod';
const responseSchema = z.object({ ok: z.boolean(), description: z.string().optional(), result: z.unknown().optional() });
export async function telegram(method: string, body: object): Promise<unknown> {
  const key = process.env['TELEGRAM_API_KEY'];
  const gatewayKey = process.env['LOVABLE_API_KEY'];
  if (!key || !gatewayKey) throw new Error('Telegram connection is not configured');
  const response = await fetch(`https://connector-gateway.lovable.dev/telegram/${method}`, { method: 'POST', headers: { Authorization: `Bearer ${gatewayKey}`, 'X-Connection-Api-Key': key, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  if (!response.ok) {
    const body = await response.text();
    console.error(`Telegram failed [${response.status}]: ${body}`);
    throw new Error(`Telegram failed [${response.status}]: ${body}`);
  }
  const data = responseSchema.parse(await response.json());
  if (!data.ok) throw new Error(`Telegram rejected request: ${data.description ?? 'unknown error'}`);
  return data.result;
}
export async function sendMessage(chatId: number, text: string, replyMarkup?: object): Promise<void> {
  await telegram('sendMessage', { chat_id: chatId, text, ...(replyMarkup ? { reply_markup: replyMarkup } : {}) });
}
