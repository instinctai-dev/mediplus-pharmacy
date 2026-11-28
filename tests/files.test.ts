import { describe, expect, it } from 'vitest';
import { parseCsv, parseJson, toCsv, toJson, toXlsx, zipStore, crc32 } from '../electron/files';
import { receiptHtml } from '../electron/receipt';
import en from '../src/i18n/en';
import ar from '../src/i18n/ar';

const data = { title: 'T', columns: [{ key: 'a', label: 'A' }, { key: 'b', label: 'B' }], rows: [{ a: 'x,"y"', b: 1 }, { a: '=cmd()', b: null }] };

describe('csv/json', () => {
  it('round-trips quoted values and neutralises formulas', () => {
    const rows = parseCsv(toCsv(data));
    expect(rows[0]).toEqual({ A: 'x,"y"', B: '1' });
    expect(rows[1].A.startsWith("'")).toBe(true);
  });
  it('parses CRLF and multi-line cells', () => {
    expect(parseCsv('a,b\r\n"1\n2",3\r\n')).toEqual([{ a: '1\n2', b: '3' }]);
  });
  it('json export/import', () => {
    expect(parseJson(toJson(data))).toHaveLength(2);
    expect(() => parseJson('[1,2]')).toThrow();
  });
});

describe('xlsx', () => {
  it('produces a zip with the required parts', () => {
    const buf = toXlsx(data);
    expect(buf.readUInt32LE(0)).toBe(0x04034b50);
    expect(buf.includes(Buffer.from('xl/worksheets/sheet1.xml'))).toBe(true);
    expect(crc32(Buffer.from('123456789'))).toBe(0xcbf43926);
    expect(zipStore([{ name: 'a', data: Buffer.from('hi') }]).length).toBeGreaterThan(30);
  });
});

describe('receipt', () => {
  it('escapes html', () => {
    const h = receiptHtml({ title: '<b>x</b>', lines: [{ label: '<i>', qty: 2, price: 1.5 }], total: 3, currency: 'EGP', rtl: true });
    expect(h).not.toContain('<b>x</b>');
    expect(h).toContain('dir="rtl"');
    expect(h).toContain('3.00 EGP');
  });
});

describe('i18n', () => {
  it('Arabic has every English key', () => {
    expect(Object.keys(ar).sort()).toEqual(Object.keys(en).sort());
  });
});
