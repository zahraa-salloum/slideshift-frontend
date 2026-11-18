import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';

import { TemplatesApi } from '../../../core/data/templates.api';
import { Template } from '../../../core/models/template.model';
import { TemplateCarousel } from './template-carousel';

const TEMPLATES = ['classic', 'horizon', 'vanguard', 'ember'].map(
  (id) =>
    ({
      id,
      kind: 'slides',
      name: id.charAt(0).toUpperCase() + id.slice(1),
      description: `The ${id} look`,
      default_in: [],
    }) as unknown as Template,
);

describe('TemplateCarousel', () => {
  it('shows every template as a card, marks the chosen one and reports a pick', () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: TemplatesApi, useValue: { example: () => of({ template: null, pages: [] }) } },
      ],
    });
    const fixture = TestBed.createComponent(TemplateCarousel);
    fixture.componentRef.setInput('kind', 'slides');
    fixture.componentRef.setInput('templates', TEMPLATES);
    fixture.componentRef.setInput('selected', 'horizon');
    fixture.detectChanges();
    const host = fixture.nativeElement as HTMLElement;
    expect([...host.querySelectorAll('.name')].map((n) => n.textContent?.trim())).toEqual([
      'Classic',
      'Horizon',
      'Vanguard',
      'Ember',
    ]);
    expect(host.querySelector('.card--on .name')?.textContent?.trim()).toBe('Horizon');
    expect(host.querySelector('[role="radiogroup"]')).not.toBeNull();
    expect(host.querySelector('[aria-label="More templates"]')).not.toBeNull();

    const picked: string[] = [];
    fixture.componentInstance.picked.subscribe((id) => picked.push(id));
    host.querySelectorAll<HTMLInputElement>('input[type="radio"]')[3].click();
    expect(picked).toEqual(['ember']);
  });

  it('keeps each hidden radio inside its card, so choosing one does not scroll the page sideways', () => {
    // Choosing a template focuses its hidden radio, and the browser scrolls it into view. With the radio
    // placed against the page, the whole wizard moved 518 px to the side (row 206).
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: TemplatesApi, useValue: { example: () => of({ template: null, pages: [] }) } },
      ],
    });
    const fixture = TestBed.createComponent(TemplateCarousel);
    fixture.componentRef.setInput('kind', 'lesson');
    fixture.componentRef.setInput('templates', TEMPLATES);
    fixture.detectChanges();
    const card = (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>('.card')!;
    expect(getComputedStyle(card).position).toBe('relative');
  });
});
