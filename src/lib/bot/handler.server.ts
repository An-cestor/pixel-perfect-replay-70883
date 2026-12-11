import { supabaseAdmin as db } from '@/integrations/supabase/client.server';
import { exportCustomers, exportNotifications, exportTransactions, exportVouchers, salesOverview } from './exports.server';
import { adminKeyboard, customerKeyboard, privateActor, welcomeText, type BotUpdate } from './protocol';
import { sendMessage, telegram } from './telegram.server';

export async function isAdmin(chatId: number): Promise<boolean> {
  const { data, error } = await db.from('bot_admins').select('chat_id').eq('chat_id', chatId).maybeSingle();
  if (error) throw error;
  return data !== null;
}
async function menu(chatId: number): Promise<void> { await sendMessage(chatId, welcomeText, customerKeyboard); }
async function packages(chatId: number): Promise<void> {
  const { data, error } = await db.from('internet_packages').select('id,name,price_ngn').eq('active', true).order('price_ngn').limit(30);
  if (error) throw error;
  await sendMessage(chatId, 'Choose your internet package:', { inline_keyboard: [...(data ?? []).map(p => [{ text: `${p.name} — ₦${p.price_ngn.toLocaleString('en-NG')}`, callback_data: `package:${p.id}` }]), [{ text: 'Main Menu', callback_data: 'menu' }]] });
}
async function vouchers(chatId: number): Promise<void> {
  const { data, error } = await db.from('internet_vouchers').select('code').eq('chat_id', chatId).order('created_at', { ascending: false }).limit(20);
  if (error) throw error;
  if (!data?.length) { await sendMessage(chatId, 'You have no linked vouchers yet.', customerKeyboard); return; }
  await sendMessage(chatId, 'Your vouchers:', { inline_keyboard: [...data.map(v => [{ text: v.code, callback_data: `voucher:${v.code}` }]), [{ text: 'Main Menu', callback_data: 'menu' }]] });
}
async function adminSection(chatId: number, action: string): Promise<void> {
  if (!(await isAdmin(chatId))) { await sendMessage(chatId, 'Administrator access is restricted.'); return; }
  if (action === 'admin:4') {
    const { data, error } = await db.from('internet_packages').select('id,name,price_ngn,active,omada_group_id').order('price_ngn').limit(30);
    if (error) throw error;
    await sendMessage(chatId, (data ?? []).map(p => `${p.name}: ₦${p.price_ngn} · ${p.active ? 'Active' : 'Inactive'}\nID: ${p.id}\nOmada group: ${p.omada_group_id ?? 'Not mapped'}`).join('\n\n') + '\n\nChange price: /price package-id amount\nActivate: /enable package-id\nDeactivate: /disable package-id', adminKeyboard);
    return;
  }
  if (action === 'admin:0') { await salesOverview(chatId); return; }
  if (action === 'admin:1') { await exportTransactions(chatId); return; }
  if (action === 'admin:2') { await exportVouchers(chatId); return; }
  if (action === 'admin:3') { await exportCustomers(chatId); return; }
  if (action === 'admin:5') { await exportNotifications(chatId); return; }
  if (action === 'admin:6') { await sendMessage(chatId, 'Omada connection is not configured or verified. Voucher issuance and usage checks remain disabled.', adminKeyboard); return; }
  await sendMessage(chatId, 'This section is awaiting the payment and Omada connections.', adminKeyboard);
}
async function adminEdit(chatId: number, text: string): Promise<void> {
  if (!(await isAdmin(chatId))) { await sendMessage(chatId, 'Administrator access is restricted.'); return; }
  const [command, id, value] = text.trim().split(/\s+/);
  if (!id) { await sendMessage(chatId, 'Please include a package ID.'); return; }
  if (command === '/price') {
    const price = Number(value);
    if (!Number.isSafeInteger(price) || price <= 0 || price > 10000000) { await sendMessage(chatId, 'Enter a whole naira amount between 1 and 10000000.'); return; }
    const { data, error } = await db.from('internet_packages').update({ price_ngn: price }).eq('id', id).select('name').maybeSingle();
    if (error) throw error;
    await sendMessage(chatId, data ? `${data.name} price updated to ₦${price}.` : 'Package not found.');
    return;
  }
  const { data, error } = await db.from('internet_packages').update({ active: command === '/enable' }).eq('id', id).select('name').maybeSingle();
  if (error) throw error;
  await sendMessage(chatId, data ? `${data.name} ${command === '/enable' ? 'activated' : 'deactivated'}.` : 'Package not found.');
}
export async function handleUpdate(update: BotUpdate): Promise<void> {
  const chatId = privateActor(update);
  if (chatId === null) return;
  const actor = update.callback_query?.from ?? update.message?.from;
  const { error: customerError } = await db.from('bot_customers').upsert({ chat_id: chatId, username: actor?.username ?? null, first_name: actor?.first_name ?? null });
  if (customerError) throw customerError;
  if (update.callback_query) {
    try { await telegram('answerCallbackQuery', { callback_query_id: update.callback_query.id }); }
    catch (error) { console.error('Callback acknowledgement failed; continuing with the request', error); }
  }
  const action = update.callback_query?.data ?? update.message?.text ?? '';
  if (action === '/admin' || action === 'admin') {
    if (!(await isAdmin(chatId))) { await sendMessage(chatId, 'Administrator access is restricted.'); return; }
    await sendMessage(chatId, 'ADMIN MENU', adminKeyboard); return;
  }
  if (action.startsWith('admin:')) { await adminSection(chatId, action); return; }
  if (/^\/(price|enable|disable)(\s|$)/.test(action)) { await adminEdit(chatId, action); return; }
  if (action === 'buy') { await packages(chatId); return; }
  if (action.startsWith('package:')) {
    const { data, error } = await db.from('internet_packages').select('name,price_ngn').eq('id', action.slice(8)).eq('active', true).maybeSingle();
    if (error) throw error;
    await sendMessage(chatId, data ? `${data.name}\nPrice: ₦${data.price_ngn.toLocaleString('en-NG')}\n\nPurchases are not available yet. Payment and voucher delivery connections are being verified. You have not been charged.` : 'This package is unavailable.', customerKeyboard); return;
  }
  if (action === 'vouchers') { await vouchers(chatId); return; }
  if (action === 'balance' || action.startsWith('voucher:')) {
    await sendMessage(chatId, 'Live voucher balance checks are unavailable until the Omada connection is verified. No balance estimate will be shown.', customerKeyboard); return;
  }
  if (action === 'support') {
    await sendMessage(chatId, 'Send your support message here.');
    const { error } = await db.from('bot_customers').update({ state: 'support' }).eq('chat_id', chatId);
    if (error) throw error;
    return;
  }
  const { data: customer, error: stateError } = await db.from('bot_customers').select('state').eq('chat_id', chatId).single();
  if (stateError) throw stateError;
  if (customer.state === 'support' && !action.startsWith('/') && action !== 'menu') {
    const { data: admins, error } = await db.from('bot_admins').select('chat_id').limit(10);
    if (error) throw error;
    if (!admins?.length) { await sendMessage(chatId, 'Support is not available yet. Please try again later.', customerKeyboard); return; }
    for (const admin of admins) await sendMessage(admin.chat_id, `Customer support\nChat ID: ${chatId}\n${action}`);
    const { error: clearError } = await db.from('bot_customers').update({ state: null }).eq('chat_id', chatId);
    if (clearError) throw clearError;
    await sendMessage(chatId, 'Your message has been sent to customer support.', customerKeyboard); return;
  }
  await menu(chatId);
}
