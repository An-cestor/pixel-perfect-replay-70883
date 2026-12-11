import { createFileRoute } from '@tanstack/react-router';
import { updateSchema, validWebhookSecret, webhookSecret } from '@/lib/bot/protocol';

export const Route = createFileRoute('/api/public/telegram/webhook')({
  server: { handlers: { POST: async ({ request }) => {
    const key = process.env['TELEGRAM_API_KEY'];
    if (!key) return new Response('Telegram is not configured', { status: 503 });
    if (!validWebhookSecret(request.headers.get('X-Telegram-Bot-Api-Secret-Token') ?? '', webhookSecret(key))) return new Response('Unauthorized', { status: 401 });
    const raw = await request.text();
    if (raw.length > 65536) return new Response('Payload too large', { status: 413 });
    let input: unknown;
    try { input = JSON.parse(raw); } catch { return new Response('Invalid JSON', { status: 400 }); }
    const parsed = updateSchema.safeParse(input);
    if (!parsed.success) return new Response('Invalid update', { status: 400 });
    const { supabaseAdmin: db } = await import('@/integrations/supabase/client.server');
    const claimToken = crypto.randomUUID();
    const { data: claim, error } = await db.rpc('claim_bot_update', { p_update_id: parsed.data.update_id, p_claim_token: claimToken });
    if (error) return new Response('Storage unavailable', { status: 503 });
    if (claim === 'completed') return Response.json({ ok: true, duplicate: true });
    if (claim !== 'claimed') return new Response('Update is being processed; retry later', { status: 503 });
    try {
      const { handleUpdate } = await import('@/lib/bot/handler.server');
      await handleUpdate(parsed.data);
      const { error: completedError } = await db.from('bot_updates').update({ processed_at: new Date().toISOString() }).eq('update_id', parsed.data.update_id).eq('claim_token', claimToken);
      if (completedError) throw completedError;
      return Response.json({ ok: true });
    } catch (error) {
      console.error('Telegram update processing failed', error);
      const { error: cleanupError } = await db.from('bot_updates').update({ lease_expires_at: new Date(0).toISOString() }).eq('update_id', parsed.data.update_id).eq('claim_token', claimToken);
      if (cleanupError) console.error('Telegram retry cleanup failed', cleanupError);
      return new Response('Processing failed; retry delivery', { status: 503 });
    }
  } } },
});
