import { parseValue, pictureStyles, toggleStyle, withDraft } from './figure-editor';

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

describe('new picture prompt helpers', () => {
  it('adds a style once and takes it out on a second click', () => {
    const flat = pictureStyles('')[0].text;
    const once = toggleStyle('A triangle.', flat);
    expect(once).toBe(`A triangle. ${flat}`);
    expect(toggleStyle(once, flat)).toBe('A triangle.');
  });

  it('names the course colours only when there are some', () => {
    expect(pictureStyles('').some((s) => s.label === 'Slide colours')).toBe(false);
    const colours = pictureStyles('teal and blue').find((s) => s.label === 'Slide colours');
    expect(colours?.text).toBe('Use mostly teal and blue colours.');
  });

  it('puts a draft under the words already written, within the limit', () => {
    expect(withDraft('', 'A triangle.')).toBe('A triangle.');
    expect(withDraft('Make it blue.', 'A triangle.')).toBe('Make it blue.\n\nA triangle.');
    expect(withDraft('x'.repeat(990), 'A triangle.', 1000).length).toBe(1000);
  });
});
