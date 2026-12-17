import { describe, expect, it } from 'vitest';
import { csvCell } from './csv.js';

describe('csvCell', () => {
  it('quotes normal text', () => {
    expect(csvCell('Sara Mostafa')).toBe('"Sara Mostafa"');
  });

  it('doubles an inner quote', () => {
    expect(csvCell('say "hi"')).toBe('"say ""hi"""');
  });

  it.each([
    ['=cmd', `"'=cmd"`],
    ['+1', `"'+1"`],
    ['-1', `"'-1"`],
    ['@x', `"'@x"`],
    ['\tx', `"'\tx"`],
    ['\rx', `"'\rx"`],
  ])('guards %j against formula injection', (input, expected) => {
    expect(csvCell(input)).toBe(expected);
  });

  it('writes numbers and empty values', () => {
    expect(csvCell(42)).toBe('"42"');
    expect(csvCell(null)).toBe('""');
  });
});
