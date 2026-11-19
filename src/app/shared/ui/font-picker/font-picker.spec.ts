import { TestBed } from '@angular/core/testing';

import { FONT_OPTIONS, FontPicker } from './font-picker';

describe('FontPicker', () => {
  it('shows every font in its own face, marks the chosen one and reports a pick', () => {
    // Row 227: nine fonts in one row, like the template carousel.
    const fixture = TestBed.createComponent(FontPicker);
    fixture.componentRef.setInput('value', 'Lexend');
    fixture.detectChanges();
    const host = fixture.nativeElement as HTMLElement;
    const names = [...host.querySelectorAll('.name')].map((n) => n.textContent?.trim());
    expect(names).toEqual(FONT_OPTIONS.map((f) => f.name));
    expect(host.querySelector('.card--on .name')?.textContent?.trim()).toBe('Lexend');
    const sample = host.querySelectorAll<HTMLElement>('.sample')[6];
    expect(sample.style.fontFamily).toContain('Merriweather');
    const picked: string[] = [];
    fixture.componentInstance.picked.subscribe((f) => picked.push(f));
    host.querySelectorAll<HTMLInputElement>('input[type="radio"]')[3].click();
    expect(picked).toEqual(['Atkinson Hyperlegible']);
  });
});
