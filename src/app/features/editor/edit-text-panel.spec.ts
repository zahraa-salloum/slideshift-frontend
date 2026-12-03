import { ComponentRef } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { TextField } from '../../core/models/editor.model';
import { EditTextPanel, removable } from './edit-text-panel';

const field = (path: string, label: string, value: string): TextField => ({
  path,
  label,
  value,
  was: null,
});

// Row 286: every text but the title and a quiz question can be removed, and the last one too.
describe('EditTextPanel remove', () => {
  let fixture: ComponentFixture<EditTextPanel>;
  let ref: ComponentRef<EditTextPanel>;
  let emitted: { path: string; value: string }[];

  function setup(fields: TextField[], draft: Record<string, string> = {}): HTMLElement {
    fixture = TestBed.createComponent(EditTextPanel);
    ref = fixture.componentRef;
    ref.setInput('fields', fields);
    ref.setInput('draft', draft);
    emitted = [];
    fixture.componentInstance.edited.subscribe((e) => emitted.push(e));
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  const removeButtons = (el: HTMLElement) =>
    Array.from(el.querySelectorAll<HTMLButtonElement>('button[aria-label^="Remove"]'));

  it('offers Remove on every text but the title', () => {
    const el = setup([
      field('title', 'Title', 'T'),
      field('items.0.text', 'Step 1', 'a'),
      field('items.1.text', 'Step 2', 'b'),
    ]);
    expect(removeButtons(el).map((b) => b.getAttribute('aria-label'))).toEqual([
      'Remove Step 1',
      'Remove Step 2',
    ]);
    removeButtons(el)[1].click();
    expect(emitted).toEqual([{ path: 'items.1.text', value: '' }]);
  });

  it('shows a removed text with Keep it, and lets the last text go too', () => {
    const el = setup(
      [
        field('title', 'Title', 'T'),
        field('items.0.text', 'Step 1', 'a'),
        field('items.1.text', 'Step 2', 'b'),
      ],
      { 'items.0.text': '' },
    );
    expect(el.textContent).toContain('Removed: "a"');
    // The last text left was refused ("Keep at least one text besides the title").
    expect(removeButtons(el).map((b) => b.getAttribute('aria-label'))).toEqual(['Remove Step 2']);
    const keep = Array.from(el.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Keep it'),
    )!;
    keep.click();
    expect(emitted).toEqual([{ path: 'items.0.text', value: 'a' }]);
  });

  it('never removes a title, a heading or a quiz question', () => {
    expect(removable('title')).toBe(false);
    expect(removable('heading')).toBe(false);
    expect(removable('questions.0.question')).toBe(false);
    expect(removable('left.heading')).toBe(true);
    expect(removable('options.1')).toBe(true);
  });
});

describe('EditTextPanel add text', () => {
  function setup(draft: Record<string, string>, canAdd = true) {
    const fixture = TestBed.createComponent(EditTextPanel);
    fixture.componentRef.setInput('fields', [
      field('title', 'Title', 'T'),
      field('items.0.text', 'Bullet 1', 'a'),
    ]);
    fixture.componentRef.setInput('draft', draft);
    fixture.componentRef.setInput('canAdd', canAdd);
    const emitted: { path: string; value: string }[] = [];
    fixture.componentInstance.edited.subscribe((e) => emitted.push(e));
    fixture.detectChanges();
    return { el: fixture.nativeElement as HTMLElement, emitted };
  }
  const button = (el: HTMLElement, text: string) =>
    Array.from(el.querySelectorAll('button')).find((b) => b.textContent?.includes(text));

  it('opens a new text box that is sent as "add"', () => {
    const closed = setup({});
    button(closed.el, 'Add text')!.click();
    expect(closed.emitted).toEqual([{ path: 'add', value: '' }]);
    const open = setup({ add: 'My words' });
    const box = open.el.querySelector<HTMLTextAreaElement>('#text-add')!;
    expect(box.value).toBe('My words');
    expect(open.el.textContent).toContain('Added as a paragraph');
    box.value = 'My own words';
    box.dispatchEvent(new Event('input'));
    expect(open.emitted).toEqual([{ path: 'add', value: 'My own words' }]);
    expect(button(open.el, 'Add text')).toBeUndefined();
  });

  it('is not offered where there is no place for it', () => {
    expect(button(setup({}, false).el, 'Add text')).toBeUndefined();
  });

  it('allows one addition: hidden while the added paragraph is there, back once it is removed', () => {
    const fixture = TestBed.createComponent(EditTextPanel);
    const added = { ...field('items.1.text', 'Line 2', 'My line'), added: true };
    fixture.componentRef.setInput('fields', [
      field('title', 'Title', 'T'),
      field('items.0.text', 'Bullet 1', 'a'),
      added,
    ]);
    fixture.componentRef.setInput('draft', {});
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(button(el, 'Add text')).toBeUndefined();
    fixture.componentRef.setInput('draft', { 'items.1.text': '' }); // removed in this edit
    fixture.detectChanges();
    expect(button(el, 'Add text')).toBeTruthy();
  });
});
