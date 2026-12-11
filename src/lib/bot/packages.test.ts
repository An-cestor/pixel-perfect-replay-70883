import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// Check the configuration actually applied to the database, not a separate mock catalog.
const seed = readFileSync('drizzle/migrations/0000_telegram_bot_foundation.sql', 'utf8');
const rows = Array.from(seed.matchAll(/\('([^']+)','([^']+)',(\d+),(NULL|[\d.]+),(\d+),(NULL|\d+)\)/g), match => ({
  id: match[1], name: match[2], price: Number(match[3]), data: match[4] === 'NULL' ? null : Number(match[4]), devices: Number(match[5]), hours: match[6] === 'NULL' ? null : Number(match[6]),
}));
describe('Dot Connector package configuration', () => {
  it.each([
    ['1.5GB', 300], ['7.5GB', 1000], ['25GB', 3000], ['50GB', 5000], ['100GB', 10000],
    ['Unlimited – 1 device', 10000], ['Unlimited – 2 devices', 15000], ['Unlimited – 3 devices', 20000], ['Daily Unlimited – 1 device', 1000],
  ])('%s costs ₦%s', (name, price) => { expect(rows.find(row => row.name === name)?.price).toBe(price); });
  it.each(['unlimited-1', 'unlimited-2', 'unlimited-3'])('%s has 30 days validity', id => { expect(rows.find(row => row.id === id)?.hours).toBe(720); });
  it('daily unlimited has 24 hours validity', () => { expect(rows.find(row => row.id === 'daily-1')?.hours).toBe(24); });
  it.each(['data-1-5','data-7-5','data-25','data-50','data-100'])('%s does not override Omada group validity', id => { expect(rows.find(row => row.id === id)?.hours).toBeNull(); });
});