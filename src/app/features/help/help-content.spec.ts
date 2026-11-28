import { GUIDES, QUESTIONS, findGuide, guideText, matches } from './help-content';

describe('help content', () => {
  it('has unique guide addresses', () => {
    const slugs = GUIDES.map((g) => g.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    expect(slugs.every((s) => /^[a-z-]+$/.test(s))).toBe(true);
  });

  it('finds guides by address only', () => {
    expect(findGuide('checks-explained')?.title).toBe('The checks, explained');
    expect(findGuide('../admin')).toBeUndefined();
    expect(findGuide(null)).toBeUndefined();
  });

  it('searches titles and text without caring about case', () => {
    expect(matches('', 'anything')).toBe(true);
    expect(matches('POWERPOINT', 'the PowerPoint download')).toBe(true);
    const hits = GUIDES.filter((g) => matches('speaker notes', ...guideText(g)));
    expect(hits.map((g) => g.slug)).toEqual(['uploading-decks']);
    expect(QUESTIONS.length).toBe(6);
  });

  it('no longer mentions creative slides or the removed settings', () => {
    const text = [
      ...GUIDES.flatMap((g) => guideText(g)),
      ...QUESTIONS.flatMap((q) => [q.question, q.answer]),
    ].join(' ');
    expect(text).not.toMatch(/creative/i);
    expect(text).not.toMatch(/how much may change/i);
    expect(text).not.toMatch(/explanations/i);
  });
});
