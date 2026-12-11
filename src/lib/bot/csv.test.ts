import { describe, expect, it } from 'vitest';
import { toCsv } from './csv';

describe('Dot Connector CSV exports', () => {
  it('separates fields with commas and ends every record with a CRLF', () => {
    expect(toCsv(['Name', 'Price'], [['Daily', 500], ['Weekly', 2000]])).toBe('Name,Price\r\nDaily,500\r\nWeekly,2000\r\n');
  });

  it('wraps a value containing a comma in quotes', () => {
    expect(toCsv(['Note'], [['Paid, confirmed']])).toBe('Note\r\n"Paid, confirmed"\r\n');
  });

  it('doubles quotes embedded inside a value', () => {
    expect(toCsv(['Note'], [['He said "no"']])).toBe('Note\r\n"He said ""no"""\r\n');
  });

  it('renders an empty cell for a missing value', () => {
    expect(toCsv(['Ref', 'Reason'], [['TX1', null]])).toBe('Ref,Reason\r\nTX1,\r\n');
  });

  it('writes a date as an ISO timestamp', () => {
    expect(toCsv(['At'], [[new Date('2026-12-11T18:00:00.000Z')]])).toBe('At\r\n2026-12-11T18:00:00.000Z\r\n');
  });

  it('neutralises a text value that a spreadsheet would run as a formula', () => {
    expect(toCsv(['Note'], [['=HYPERLINK("http://evil")']])).toBe('Note\r\n"\'=HYPERLINK(""http://evil"")"\r\n');
  });

  it('leaves a negative number untouched', () => {
    expect(toCsv(['Delta'], [[-5]])).toBe('Delta\r\n-5\r\n');
  });
});
