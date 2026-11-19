import { CourseDefaults, DEFAULT_PICTURES } from '../../../core/models/course.model';
import { TestBed } from '@angular/core/testing';

import { WIZARD_STORAGE, WizardStore } from '../../new-project/wizard.store';
import {
  completeDefaults,
  normalizeHex,
  sameSettings,
  validColors,
  withChoices,
} from './course-defaults';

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

  it('shows the wizard choices of a course without changing them, and saves what is changed', () => {
    // Row 217: the course page shows the wizard's own choices, from a store that keeps no draft.
    TestBed.configureTestingModule({
      providers: [WizardStore, { provide: WIZARD_STORAGE, useValue: null }],
    });
    const store = TestBed.inject(WizardStore);
    const defaults = completeDefaults(OLD);
    const course = {
      id: 'c1',
      code: 'CENG415',
      name: 'Networks',
      term: 'Fall',
      colors: ['#000000', '#ffffff', '#0b6e85', '#4f9eaf'],
      defaults,
      project_count: 0,
      needs_review_count: 0,
      failed_count: 0,
      created_at: '',
      updated_at: '',
    };
    store.applyCourse(course);
    const shown = withChoices(defaults, store.slidesAi(), store.lessonAi(), store.creativeAi());
    expect(sameSettings({ colors: [], defaults }, { colors: [], defaults: shown })).toBe(true);
    store.lessonAi.update((ai) => ({ ...ai, components: ['text', 'quiz'] }));
    const changed = withChoices(defaults, store.slidesAi(), store.lessonAi(), store.creativeAi());
    expect(changed.lesson_components).toEqual(['text', 'quiz']);
    expect(changed.slides_footer).toBe(defaults.slides_footer);
  });
});
