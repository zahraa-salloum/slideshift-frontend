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

  it('asks for the upload step until course, name, deck and consent are there', () => {
    expect(store.firstIncomplete()).toBe('upload');
    store.courseId.set('c1');
    store.setDeck(deck);
    expect(store.firstIncomplete()).toBe('upload'); // consent still missing
    store.consent.set(true);
    expect(store.firstIncomplete()).toBeNull();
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

  it('stops at the look step while the colours are not readable', () => {
    store.courseId.set('c1');
    store.setDeck(deck);
    store.consent.set(true);
    store.colorsReadable.set(false);
    expect(store.firstIncomplete()).toBe('look');
    store.colorsReadable.set(true);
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

  it('turns file names into project names', () => {
    expect(titleFromFile('ch01_intro-to-algorithms.pptx')).toBe('Ch01 intro to algorithms');
    expect(titleFromFile('.pdf')).toBe('New project');
  });
});
