import { CourseDefaults, DEFAULT_PICTURES } from '../../../core/models/course.model';
import { completeDefaults, normalizeHex, sameSettings, validColors } from './course-defaults';

const OLD: CourseDefaults = {
  slides_look: 'classic',
  slides_change_level: 'light',
  lesson_template: 'classic',
  lesson_page_style: 'scroll',
  keep_slide_structure: false,
  include_quiz: false,
  figure_mode: 'rebuild',
  font: 'Inter',
};

describe('course defaults helpers', () => {
  it('writes colours the way the API stores them', () => {
    expect(normalizeHex(' 8C1D40 ')).toBe('#8c1d40');
    expect(normalizeHex('#D6A461')).toBe('#d6a461');
  });

  it('only accepts four full colours', () => {
    expect(validColors(['#000000', '#ffffff', '#0b6e85', '#4f9eaf'])).toBe(true);
    expect(validColors(['#000000', '#ffffff', '#0b6e8', '#4f9eaf'])).toBe(false);
    expect(validColors(['#000000', '#ffffff', '#0b6e85'])).toBe(false);
  });

  it('fills fields older courses do not have', () => {
    const d = completeDefaults(OLD);
    expect(d.lesson_figure_mode).toBe('rebuild');
    expect(d.slides_footer).toBe('number');
    expect(d.slides_logo).toBe('cover_footer');
    expect(d.slides_pictures).toEqual(DEFAULT_PICTURES);
    expect(d.lesson_pictures).toEqual(DEFAULT_PICTURES);
  });

  it('ignores key order when checking for changes', () => {
    const a = { colors: ['#000000'], defaults: completeDefaults(OLD) };
    const reordered = Object.fromEntries(Object.entries(a.defaults).reverse()) as CourseDefaults;
    expect(sameSettings(a, { colors: ['#000000'], defaults: reordered })).toBe(true);
    expect(
      sameSettings(a, { colors: ['#000000'], defaults: { ...a.defaults, font: 'Source Serif 4' } }),
    ).toBe(false);
  });
});
