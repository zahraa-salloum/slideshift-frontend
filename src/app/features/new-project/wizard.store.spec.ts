import { TestBed } from '@angular/core/testing';

import { Deck } from '../../core/models/wizard.model';
import { WizardStore, titleFromFile } from './wizard.store';

const deck: Deck = {
  id: 'd1',
  original_name: 'ch01_algorithms.pptx',
  kind: 'pptx',
  size_bytes: 1000,
  slide_count: 3,
  slides: [
    { number: 1, title: 'Intro', has_text: true, figures: 0 },
    { number: 2, title: 'Sorting', has_text: true, figures: 2 },
    { number: 3, title: '', has_text: false, figures: 1 },
  ],
  warnings: [],
  suggested_colors: ['#8c1d40', '#d6a461', '#1f1f1f', '#ffffff'],
  created_at: '2026-11-10T10:00:00Z',
};

describe('WizardStore', () => {
  let store: WizardStore;

  beforeEach(() => {
    sessionStorage.clear();
    TestBed.configureTestingModule({ providers: [WizardStore] });
    store = TestBed.inject(WizardStore);
  });

  it('generates a finished project again as a new project, kept over a reload', () => {
    const setup = {
      course_id: 'c1',
      deck_id: 'd1',
      title: 'Chapter 1',
      mode: 'slides' as const,
      slides: [1],
      look: store.look(),
      slides_ai: store.slidesAi(),
      lesson_ai: store.lessonAi(),
      save_as_course_default: false,
    };
    store.loadAgain('p2', setup, deck, true);
    expect(store.againOf()).toBe('p2');
    expect(store.againAsCopy()).toBe(true);
    const reloaded = TestBed.runInInjectionContext(() => new WizardStore());
    expect(reloaded.againAsCopy()).toBe(true);
    reloaded.reset();
    expect(reloaded.againAsCopy()).toBe(false);
  });

  it('opens again with the choices of a failed project, and keeps them over a reload', () => {
    store.loadAgain(
      'p1',
      {
        course_id: 'c1',
        deck_id: 'd1',
        title: 'Chapter 1',
        mode: 'lesson',
        slides: [1, 3],
        look: { ...store.look(), colors: ['#111111', '#222222', '#000000', '#ffffff'] },
        slides_ai: store.slidesAi(),
        lesson_ai: { ...store.lessonAi(), structure: 'free' },
        save_as_course_default: false,
      },
      deck,
    );
    expect(store.againOf()).toBe('p1');
    expect(store.firstIncomplete()).toBeNull(); // nothing to fill in again
    expect([...store.selected()]).toEqual([1, 3]); // not every slide, as a new upload would
    expect(store.look().colors[0]).toBe('#111111'); // not the deck's suggested colours
    expect(store.request().title).toBe('Chapter 1');

    const reloaded = TestBed.runInInjectionContext(() => new WizardStore());
    expect(reloaded.againOf()).toBe('p1');
    expect(reloaded.mode()).toBe('lesson');

    reloaded.reset();
    expect(reloaded.againOf()).toBeNull();
    expect(reloaded.deck()).toBeNull();
    expect(sessionStorage.length).toBe(0);
  });

  it('asks for the upload step until course, name, deck and consent are there', () => {
    expect(store.firstIncomplete()).toBe('upload');
    store.courseId.set('c1');
    store.setDeck(deck);
    expect(store.firstIncomplete()).toBe('upload'); // consent still missing
    store.consent.set(true);
    expect(store.firstIncomplete()).toBeNull();
    store.mode.set('pdf_slides');
    expect(store.firstIncomplete()).toBe('upload');
  });

  it('selects every slide, names the project and takes the slide colours', () => {
    store.setDeck(deck);
    expect(store.selectedCount()).toBe(3);
    expect(store.title()).toBe('Ch01 algorithms');
    expect(store.look().colors).toEqual(deck.suggested_colors);
    expect(store.figureCount()).toBe(3);
    store.toggleSlide(2, false);
    expect(store.figureCount()).toBe(1);
    store.selectAll(false);
    store.courseId.set('c1');
    store.consent.set(true);
    expect(store.firstIncomplete()).toBe('slides');
  });

  it('waits on the upload step while a new deck is being read', () => {
    // "Chapter 1 - V5" was made with the V4 deck: Continue was open while the new one was read.
    store.courseId.set('c1');
    store.setDeck(deck);
    store.consent.set(true);
    expect(store.firstIncomplete()).toBeNull();
    store.uploading.set(true);
    expect(store.firstIncomplete()).toBe('upload');
    store.uploading.set(false);
    expect(store.firstIncomplete()).toBeNull();
  });

  it('lets the lecturer continue with colours that are hard to read', () => {
    store.courseId.set('c1');
    store.setDeck(deck);
    store.consent.set(true);
    store.colorsReadable.set(false);
    expect(store.firstIncomplete()).toBeNull();
  });

  it('builds the API request with sorted slides', () => {
    store.courseId.set('c1');
    store.setDeck(deck);
    store.toggleSlide(1, false);
    store.toggleSlide(1, true);
    const request = store.request();
    expect(request.slides).toEqual([1, 2, 3]);
    expect(request.deck_id).toBe('d1');
    expect(request.mode).toBe('slides');
  });

  it('survives a reload through sessionStorage, and clear() forgets it', () => {
    store.courseId.set('c1');
    store.setDeck(deck);
    const again = TestBed.runInInjectionContext(() => new WizardStore());
    expect(again.deck()?.id).toBe('d1');
    again.clear();
    const fresh = TestBed.runInInjectionContext(() => new WizardStore());
    expect(fresh.deck()).toBeNull();
  });

  it('ignores damaged saved state', () => {
    sessionStorage.setItem('ss_new_project', '{not json');
    const restored = TestBed.runInInjectionContext(() => new WizardStore());
    expect(restored.deck()).toBeNull();
  });

  it('sends creative choices, takes them from the course, and keeps them over a reload', () => {
    store.courseId.set('c1');
    store.setDeck(deck);
    store.mode.set('creative');
    expect(store.slideBased()).toBe(true);
    expect(store.modeLabel()).toBe('Creative slides');
    store.creativeAi.update((ai) => ({ ...ai, pictures: 5, theme: 'watercolour' }));
    store.save();
    const request = store.request();
    expect(request.mode).toBe('creative');
    expect(request.creative_ai?.pictures).toBe(5);
    expect(request.creative_ai?.layouts).toContain('bullets');

    const again = TestBed.runInInjectionContext(() => new WizardStore());
    expect(again.mode()).toBe('creative');
    expect(again.creativeAi().theme).toBe('watercolour');

    store.applyCourse({
      id: 'c2',
      code: 'CMPS 200',
      name: 'Algorithms',
      term: 'Fall',
      colors: ['#8c1d40', '#d6a461', '#1f1f1f', '#ffffff'],
      defaults: {
        slides_look: 'classic',
        lesson_template: 'classic',
        font: 'Inter',
        slides_change_level: 'light',
        figure_mode: 'keep',
        keep_slide_structure: false,
        include_quiz: false,
        lesson_page_style: 'slides',
        creative: { ...store.creativeAi(), pictures: 12, text: 'main', theme_text: 'calm campus' },
      },
      project_count: 0,
      needs_review_count: 0,
      failed_count: 0,
      created_at: '',
      updated_at: '',
    });
    expect(store.creativeAi().pictures).toBe(12);
    expect(store.creativeAi().text).toBe('main');
  });

  it('turns file names into project names', () => {
    expect(titleFromFile('ch01_intro-to-algorithms.pptx')).toBe('Ch01 intro to algorithms');
    expect(titleFromFile('.pdf')).toBe('New project');
  });

  it('starts every mode from all of the course defaults', () => {
    // Row 217: the course set only part of what each wizard asks.
    store.applyCourse({
      id: 'c3',
      code: 'CENG415',
      name: 'Networks',
      term: 'Fall',
      colors: ['#8c1d40', '#d6a461', '#1f1f1f', '#ffffff'],
      defaults: {
        slides_look: 'classic',
        lesson_template: 'classic',
        font: 'Inter',
        slides_change_level: 'rich',
        figure_mode: 'rebuild',
        keep_slide_structure: true,
        lesson_page_style: 'slides',
        slides_layouts: ['title', 'quiz'],
        lesson_components: ['text', 'quiz'],
        lesson_ai_explanations: true,
        lesson_figure_mode: 'rebuild',
        lesson_diagram_kinds: ['flow'],
        lesson_unverified: 'show_with_warning',
        lesson_show_original: false,
        creative_layouts: ['bullets'],
      },
      project_count: 0,
      needs_review_count: 0,
      failed_count: 0,
      created_at: '',
      updated_at: '',
    });
    expect(store.slidesAi()).toEqual(
      expect.objectContaining({
        // Saved as rich, used as light: How much may change is gone.
        change_level: 'light',
        figure_mode: 'rebuild',
        layouts: ['title', 'quiz'],
      }),
    );
    expect(store.lessonAi()).toEqual(
      expect.objectContaining({
        // A course saved with the slides kept as they are regroups now: that choice is gone.
        structure: 'free',
        components: ['text', 'quiz'],
        // Saved on, used off: AI written text is gone.
        ai_explanations: false,
        figure_mode: 'rebuild',
        diagram_kinds: ['flow'],
        unverified: 'show_with_warning',
        show_original_button: false,
      }),
    );
    expect(store.creativeAi().layouts).toEqual(['bullets']);
  });

  it('starts from the course colours, and a deck read later does not replace them', () => {
    // Row 237: the course's saved colours are the default, not the ones guessed from the slides.
    const colors = ['#cf0a0a', '#dc5f00', '#000000', '#eeeeee'];
    store.applyCourse({
      id: 'c4',
      code: 'CENG400',
      name: 'Computer Organization',
      term: 'Fall',
      colors,
      defaults: { slides_look: 'classic', lesson_template: 'classic', font: 'Inter' },
      project_count: 0,
      needs_review_count: 0,
      failed_count: 0,
      created_at: '',
      updated_at: '',
    } as never);
    store.setDeck(deck);
    expect(store.look().color_source).toBe('course');
    expect(store.look().colors).toEqual(colors);
  });

  it('forgets the project just started, so the next one does not show its deck', () => {
    // Row 218: a project was started and left processing; New project still showed its deck.
    store.setDeck(deck);
    store.title.set('Chapter 3');
    store.lessonAi.update((ai) => ({ ...ai, ai_explanations: true }));
    store.reset();
    expect(store.deck()).toBeNull();
    expect(store.title()).toBe('');
    expect(store.selectedCount()).toBe(0);
    expect(store.lessonAi().ai_explanations).toBe(false);
    expect(sessionStorage.length).toBe(0);
  });

  it('starts from a template chosen on its preview, and forgets it on cancel', () => {
    // Row 231: a lesson template makes a lecture, chosen on the Look step whatever the course has.
    store.setDeck(deck);
    store.startFrom({ kind: 'lesson', id: 'studio' });
    expect(store.deck()).toBeNull(); // a new project
    expect(store.mode()).toBe('lesson');
    expect(store.modeAllowed('slides')).toBe(false);
    expect(store.modeAllowed('creative')).toBe(false);
    expect(store.look().lesson_template).toBe('studio');
    store.applyCourse({
      id: 'c9',
      code: 'CENG415',
      name: 'Networks',
      term: 'Fall',
      colors: ['#8c1d40', '#d6a461', '#1f1f1f', '#ffffff'],
      defaults: {
        slides_look: 'classic',
        lesson_template: 'classic',
        font: 'Inter',
        slides_change_level: 'light',
        figure_mode: 'keep',
        keep_slide_structure: false,
        lesson_page_style: 'slides',
      },
      project_count: 0,
      needs_review_count: 0,
      failed_count: 0,
      created_at: '',
      updated_at: '',
    });
    expect(store.look().lesson_template).toBe('studio'); // the course's does not replace it
    const again = TestBed.runInInjectionContext(() => new WizardStore());
    expect(again.fromTemplate()).toEqual({ kind: 'lesson', id: 'studio' }); // kept over a reload
    store.reset();
    expect(store.fromTemplate()).toBeNull();
    expect(store.modeAllowed('slides')).toBe(true);

    store.startFrom({ kind: 'slides', id: 'horizon' });
    expect(store.mode()).toBe('slides');
    expect(store.modeAllowed('lesson')).toBe(false);
    expect(store.modeAllowed('creative')).toBe(true);
    expect(store.look().slides_look).toBe('horizon');
  });
});
