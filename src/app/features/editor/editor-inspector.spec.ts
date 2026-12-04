import { TestBed } from '@angular/core/testing';

import { Check, EditorItem } from '../../core/models/editor.model';
import { EditorInspector } from './editor-inspector';

const ITEM = {
  key: 's3',
  number: 3,
  title: 'Classes',
  kind: 'cards',
  source_slides: [3],
  state: 'review',
  reason: '',
  deleted: false,
  edited: false,
  figures: 0,
  figure_ids: [],
  unapproved_ai_text: 0,
  checks: [],
} as EditorItem;

describe('EditorInspector', () => {
  it('shows only the checks of this screen on the Overview, the whole lecture apart (row 272)', () => {
    const checks: Check[] = [
      { name: 'colors', label: 'Only theme colors', status: 'pass', summary: '', scope: 'screen' },
      { name: 'lost_text', label: 'No lost text', status: 'warn', summary: '', scope: 'page' },
      { name: 'ai_text', label: 'AI written text', status: 'warn', summary: '', scope: 'page' },
    ];
    const fixture = TestBed.createComponent(EditorInspector);
    fixture.componentRef.setInput('item', { ...ITEM, state: 'pass' });
    fixture.componentRef.setInput('lesson', true);
    fixture.componentRef.setInput('checks', checks);
    fixture.detectChanges();
    const text = (fixture.nativeElement as HTMLElement).textContent!.replace(/\s+/g, ' ');
    expect(text).toContain('Checks of this screen');
    expect(text).toContain('1 passed');
    expect(text).not.toContain('warning');
    expect(text).toContain('Every check passed');
    expect(text).toContain('Whole lecture: 2 checks need a look');
    expect(text).not.toContain('No lost text');
  });

  it('groups wording warnings for PDF slides and keeps serious failures visible', () => {
    const fixture = TestBed.createComponent(EditorInspector);
    fixture.componentRef.setInput('item', ITEM);
    fixture.componentRef.setInput('pdfSlides', true);
    fixture.componentRef.setInput('checks', [
      { name: 'added_text', label: 'Added text', status: 'warn', summary: 'A wording difference' },
      { name: 'layout', label: 'Overlapping labels', status: 'fail', summary: 'Labels overlap' },
    ]);
    fixture.detectChanges();

    const host: HTMLElement = fixture.nativeElement;
    expect(host.querySelector('details summary')?.textContent).toContain('Wording differences (1)');
    expect(host.querySelector('details')?.open).toBe(false);
    expect(host.querySelector('.check__label')?.textContent).toContain('Overlapping labels');
  });

  it('says which lecture checks are about this screen and which about the whole page', () => {
    // Row 240: "This screen first, then the whole page" did not say which check was which.
    const checks: Check[] = [
      {
        name: 'changed_words',
        label: 'Changed words',
        status: 'warn',
        summary: '',
        scope: 'screen',
      },
      { name: 'added_text', label: 'No added text', status: 'fail', summary: '', scope: 'page' },
      { name: 'colors', label: 'Only theme colors', status: 'pass', summary: '', scope: 'page' },
    ];
    const fixture = TestBed.createComponent(EditorInspector);
    fixture.componentRef.setInput('item', ITEM);
    fixture.componentRef.setInput('lesson', true);
    fixture.componentRef.setInput('checks', checks);
    (fixture.componentInstance as unknown as { tab: { set(t: string): void } }).tab.set('checks');
    fixture.detectChanges();
    const labels = [...fixture.nativeElement.querySelectorAll('.check__label')].map((e: Element) =>
      e.textContent!.replace(/\s+/g, ' ').trim(),
    );
    expect(labels).toEqual([
      'This screen Changed words',
      'Whole lecture No added text',
      'Whole lecture Only theme colors',
    ]);
  });

  it('opens the next slide at the top of the panel, not where the last one was scrolled to', () => {
    // Row 242: scrolled down on one slide, the panel stayed scrolled on the next.
    const fixture = TestBed.createComponent(EditorInspector);
    fixture.componentRef.setInput('item', ITEM);
    fixture.detectChanges();
    const body: HTMLElement = fixture.nativeElement.querySelector('.inspector__body');
    body.style.height = '50px';
    body.innerHTML += '<div style="height: 500px"></div>';
    body.scrollTop = 200;
    expect(body.scrollTop).toBeGreaterThan(0);
    fixture.componentRef.setInput('item', { ...ITEM, key: 's4', number: 4 });
    fixture.detectChanges();
    expect(body.scrollTop).toBe(0);
  });

  it('offers no new AI picture on a screen that already shows a figure (row 279)', () => {
    const fixture = TestBed.createComponent(EditorInspector);
    fixture.componentRef.setInput('item', {
      ...ITEM,
      kind: 'figure',
      figure_ids: ['s45f1'],
      figures: 1,
    });
    fixture.componentRef.setInput('lesson', true);
    (fixture.componentInstance as unknown as { tab: { set(t: string): void } }).tab.set('figures');
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).not.toContain('Add an AI picture');
  });

  it('says a cover has no picture, rather than pointing to options it does not have', () => {
    // Row 247: the cover offered an AI picture that its layout never drew.
    const fixture = TestBed.createComponent(EditorInspector);
    fixture.componentRef.setInput('item', { ...ITEM, key: '1', number: 1, kind: 'title' });
    (fixture.componentInstance as unknown as { tab: { set(t: string): void } }).tab.set('figures');
    fixture.detectChanges();
    const text = fixture.nativeElement.querySelector('.figures-empty').textContent;
    expect(text).toContain('This is the cover. It shows the course logo and no picture.');
    expect(text).not.toContain('make a new picture');
  });

  it('offers an AI picture on a slide with no picture place, never on a cover (row 248)', () => {
    const fixture = TestBed.createComponent(EditorInspector);
    const instance = fixture.componentInstance as unknown as { tab: { set(t: string): void } };
    fixture.componentRef.setInput('item', { ...ITEM, kind: 'bullets' });
    instance.tab.set('figures');
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Add an AI picture');
    fixture.componentRef.setInput('item', { ...ITEM, kind: 'title' });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).not.toContain('Add an AI picture');
  });

  it('opens a dialog of what Change this slide can and can not do from the info button (row 249)', () => {
    const fixture = TestBed.createComponent(EditorInspector);
    fixture.componentRef.setInput('item', ITEM);
    fixture.detectChanges();
    const info: HTMLButtonElement = fixture.nativeElement.querySelector('.change__info');
    expect(info.getAttribute('aria-haspopup')).toBe('dialog');
    info.click();
    fixture.detectChanges();
    const dialog = document.querySelector('ss-change-help-dialog')!;
    expect(dialog.textContent).toContain('Change this slide');
    expect(dialog.textContent).toContain('Add content that is not on your slides');
    expect(dialog.textContent).toContain('use the Pictures tab');
  });

  it('lets the lecturer accept a failed check anyway, and take it back (row 261)', () => {
    const fixture = TestBed.createComponent(EditorInspector);
    const instance = fixture.componentInstance as unknown as { tab: { set(t: string): void } };
    fixture.componentRef.setInput('item', ITEM);
    fixture.componentRef.setInput('checks', [
      { name: 'structure', label: 'Structure kept', status: 'fail', summary: '1 split' },
      { name: 'ai_text', label: 'AI written text', status: 'warn', summary: '2 headings' },
    ]);
    instance.tab.set('checks');
    const accepted: unknown[] = [];
    fixture.componentInstance.acceptCheck.subscribe((a) => accepted.push(a));
    fixture.detectChanges();
    const buttons = [...fixture.nativeElement.querySelectorAll('button.approve')].map(
      (b: HTMLButtonElement) => b.textContent!.trim(),
    );
    expect(buttons).toEqual(['Accept anyway', 'Accept']);
    (fixture.nativeElement.querySelector('button.approve') as HTMLButtonElement).click();
    expect(accepted).toEqual([{ check: 'structure', page: false, accept: true }]);
    fixture.componentRef.setInput('checks', [
      {
        name: 'structure',
        label: 'Structure kept',
        status: 'fail',
        summary: '1 split',
        accepted: true,
      },
    ]);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain(
      'Accepted by you. The check found: 1 split',
    );
    const undo = [...fixture.nativeElement.querySelectorAll('button.link')].find(
      (b: HTMLButtonElement) => b.textContent!.trim() === 'Undo',
    ) as HTMLButtonElement;
    undo.click();
    expect(accepted.at(-1)).toEqual({ check: 'structure', page: false, accept: false });
  });

  it('opens Figures for a diagram to compare instead of Accept (row 298)', () => {
    const checks: Check[] = [
      {
        name: 'unverified_diagrams',
        label: 'Diagrams to compare',
        status: 'warn',
        summary: '1 rebuilt diagram could not be checked against the slide.',
        scope: 'screen',
      },
    ];
    const fixture = TestBed.createComponent(EditorInspector);
    fixture.componentRef.setInput('item', ITEM);
    fixture.componentRef.setInput('checks', checks);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const buttons = Array.from(el.querySelectorAll('button.approve')).map((b) =>
      b.textContent!.trim(),
    );
    expect(buttons).toEqual(['Open Figures']);
  });

  it('says what the title screen is made from, not "Made from ." (row 311)', () => {
    const fixture = TestBed.createComponent(EditorInspector);
    fixture.componentRef.setInput('item', {
      ...ITEM,
      kind: 'title',
      source_slides: [],
      state: 'pass',
    });
    fixture.componentRef.setInput('lesson', true);
    fixture.componentRef.setInput('checks', []);
    fixture.detectChanges();
    const text = (fixture.nativeElement as HTMLElement).textContent!.replace(/\s+/g, ' ');
    expect(text).not.toContain('Made from .');
    expect(text).toContain("The lecture's title and subtitle");
  });
});
