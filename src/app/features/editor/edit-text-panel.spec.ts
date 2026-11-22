import { ComponentRef } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { TextField } from '../../core/models/editor.model';
import { EditTextPanel, removable } from './edit-text-panel';

const field = (path: string, label: string, value: string): TextField => ({ path, label, value, was: null });

// Row 286: every text but the title and a quiz question can be removed, while another text stays.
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
    const el = setup([field('title', 'Title', 'T'), field('items.0.text', 'Step 1', 'a'), field('items.1.text', 'Step 2', 'b')]);
    expect(removeButtons(el).map((b) => b.getAttribute('aria-label'))).toEqual(['Remove Step 1', 'Remove Step 2']);
    removeButtons(el)[1].click();
    expect(emitted).toEqual([{ path: 'items.1.text', value: '' }]);
  });

  it('shows a removed text with Keep it, and never lets the last text go', () => {
    const el = setup(
      [field('title', 'Title', 'T'), field('items.0.text', 'Step 1', 'a'), field('items.1.text', 'Step 2', 'b')],
      { 'items.0.text': '' },
    );
    expect(el.textContent).toContain('Removed: "a"');
    expect(removeButtons(el)).toEqual([]); // Step 2 is the last text left
    const keep = Array.from(el.querySelectorAll('button')).find((b) => b.textContent?.includes('Keep it'))!;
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
