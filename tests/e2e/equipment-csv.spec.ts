import { expect, test } from "@playwright/test";
import { parseCsv, serializeCsv } from "../../src/features/equipment/utils/csv";

test("CSV parser handles quoted commas, escaped quotes and multi-line fields", () => {
  const rows = parseCsv('asset_code,name,notes\r\nSO-001,"Autoclave, Class B","Check ""seal""\nand water"');
  expect(rows).toEqual([{
    asset_code: "SO-001",
    name: "Autoclave, Class B",
    notes: 'Check "seal"\nand water',
  }]);
});

test("CSV parser rejects missing required columns and malformed quoted fields", () => {
  expect(() => parseCsv("name,manufacturer\nAutoclave,Brand")).toThrow(/asset_code and name/);
  expect(() => parseCsv('asset_code,name\nSO-1,"Autoclave')).toThrow(/unclosed quoted field/);
});

test("CSV export quotes fields and escapes embedded quotes", () => {
  expect(serializeCsv([{ name: 'Chair "A"', cost: 1000 }])).toBe('"name","cost"\r\n"Chair ""A""","1000"');
});
