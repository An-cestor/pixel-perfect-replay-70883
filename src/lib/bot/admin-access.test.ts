import { describe, expect, it } from 'vitest';
import { isAdmin } from './handler.server';

// Read the real private authorization table without creating customers or sending messages.
describe('Dot Connector administrator authorization', () => {
  it('authorizes the owner-provided Telegram Chat ID 7075288496', async () => {
    expect(await isAdmin(7075288496)).toBe(true);
  });
  it('denies an ID absent from the protected administrator table', async () => {
    expect(await isAdmin(-1)).toBe(false);
  });
});