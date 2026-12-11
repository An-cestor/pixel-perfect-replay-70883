import { z } from 'zod';
const responseSchema = z.object({ ok: z.boolean(), description: z.string().optional(), result: z.unknown().optional() });

function gatewayKeys(): { apiKey: string; connectionKey: string } {
  const connectionKey = process.env['TELEGRAM_API_KEY'];
  const apiKey = process.env['LOVABLE_API_KEY'];
  if (!connectionKey || !apiKey) throw new Error('Telegram connection is not configured');
  return { apiKey, connectionKey };
}

async function parseTelegramResponse(response: Response, method: string): Promise<unknown> {
  if (!response.ok) {
    const body = await response.text();
    console.error(`Telegram ${method} failed [${response.status}]: ${body}`);
    throw new Error(`Telegram ${method} failed [${response.status}]: ${body}`);
  }
  const data = responseSchema.parse(await response.json());
  if (!data.ok) throw new Error(`Telegram rejected request: ${data.description ?? 'unknown error'}`);
  return data.result;
}

export async function telegram(method: string, body: object): Promise<unknown> {
  const { apiKey, connectionKey } = gatewayKeys();
  const response = await fetch(`https://connector-gateway.lovable.dev/telegram/${method}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}`, 'X-Connection-Api-Key': connectionKey, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  return parseTelegramResponse(response, method);
}

export async function sendDocument(chatId: number, filename: string, content: string): Promise<void> {
  const { apiKey, connectionKey } = gatewayKeys();
  const form = new FormData();
  form.append('chat_id', String(chatId));
  form.append('document', new Blob([content], { type: 'text/csv' }), filename);
  const response = await fetch('https://connector-gateway.lovable.dev/telegram/sendDocument', {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}`, 'X-Connection-Api-Key': connectionKey },
    body: form,
  });
  await parseTelegramResponse(response, 'sendDocument');
}

export async function sendMessage(chatId: number, text: string, replyMarkup?: object): Promise<void> {
  await telegram('sendMessage', { chat_id: chatId, text, ...(replyMarkup ? { reply_markup: replyMarkup } : {}) });
}
