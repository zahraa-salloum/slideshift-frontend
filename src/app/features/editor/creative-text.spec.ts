import { TestBed } from '@angular/core/testing';

import { CreativeInfo, EditorItem } from '../../core/models/editor.model';
import { CreativeText } from './creative-text';

function item(key: number): EditorItem {
  return {
    key: String(key),
    number: key,
    title: `Slide ${key}`,
    kind: 'bullets',
    source_slides: [],
    state: 'pass',
    reason: '',
    deleted: false,
    edited: false,
    figures: 0,
    figure_ids: [],
    unapproved_ai_text: 0,
    checks: [],
  };
}

const INFO: CreativeInfo = {
  lines: 6,
  kept: 5,
  left_out: [{ id: '4.2', slide: 4, text: 'It merges the halves', suggested: 3 }],
  moves: [
    { slide: 1, to: [1] },
    { slide: 2, to: [2] },
    { slide: 3, to: [2] },
    { slide: 4, to: [3] },
  ],
  pictures_allowed: 8,
  pictures_made: 2,
  theme: 'match',
  theme_text: '',
  plan_fallback: false,
};

describe('CreativeText', () => {
  it('lists the lines left out and joins old slides that went to the same new slides', () => {
    const fixture = TestBed.createComponent(CreativeText);
    fixture.componentRef.setInput('info', INFO);
    fixture.componentRef.setInput('items', [item(1), item(2), item(3)]);
    fixture.componentRef.setInput('current', 2);
    fixture.detectChanges();
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('5 of 6 lines of your text are on the new slides');
    expect(text).toContain('"It merges the halves"');
    expect(text).toContain('Add to slide 3');
    expect(text).toContain('Slides 2 and 3');
    expect(text).toContain('New slide 2');

    const added: { line: string; slide: number }[] = [];
    fixture.componentInstance.add.subscribe((v) => added.push(v));
    const button = [...(fixture.nativeElement as HTMLElement).querySelectorAll('button')].find(
      (b) => b.textContent?.includes('Add to slide 3'),
    );
    button?.click();
    expect(added).toEqual([{ line: '4.2', slide: 3 }]);
  });
});
