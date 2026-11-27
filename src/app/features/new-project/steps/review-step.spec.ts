import { DEFAULT_CREATIVE } from '../../../core/models/course.model';
import { LAYOUT_OPTIONS } from '../../../shared/ui/ai-options/ai-options';
import { chosenOf, creativeSummary } from './review-step';

describe('chosenOf', () => {
  it('counts against the real list, never more chosen than there are (row 266)', () => {
    expect(chosenOf(LAYOUT_OPTIONS.length, 'layouts')).toBe(
      `${LAYOUT_OPTIONS.length} of ${LAYOUT_OPTIONS.length} layouts`,
    );
    expect(chosenOf(3, 'components')).toBe('3 of 13 components');
  });
});

describe('creativeSummary', () => {
  it('says the creative choices in one line', () => {
    const line = creativeSummary(
      { ...DEFAULT_CREATIVE, pictures: 8, theme: 'flat', theme_text: 'Calm "campus"' },
      67,
    );
    expect(line).toContain('Keep almost all of the text');
    expect(line).toContain('the AI decides how many slides (about 30 to 47)');
    expect(line).toContain('up to 8 AI pictures, Flat illustration: "Calm campus"');
    expect(line).toContain('you approve each picture');
    expect(line).toContain('your pictures left out'); // never kept now (row 348)
  });

  it('says when there are no AI pictures and a fixed number of slides', () => {
    const line = creativeSummary(
      { ...DEFAULT_CREATIVE, pictures: 0, slide_count: 20, own_pictures: 'drop' },
      40,
    );
    expect(line).toContain('about 20 slides');
    expect(line).toContain('no AI pictures');
    expect(line).not.toContain('approve');
    expect(line).toContain('your pictures left out');
  });
});
