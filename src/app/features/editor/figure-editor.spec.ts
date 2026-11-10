import { parseValue } from './figure-editor';

describe('parseValue', () => {
  it('reads numbers people type', () => {
    expect(parseValue('120')).toBe(120);
    expect(parseValue(' 1,250.5 ')).toBe(1250.5);
    expect(parseValue('-3')).toBe(-3);
  });

  it('treats an empty box as a gap', () => {
    expect(parseValue('')).toBeNull();
    expect(parseValue('   ')).toBeNull();
  });

  it('refuses what is not a number', () => {
    expect(parseValue('many')).toBeUndefined();
    expect(parseValue('12abc')).toBeUndefined();
    expect(parseValue('Infinity')).toBeUndefined();
  });
});
