import { TestBed } from '@angular/core/testing';

import { Figure } from '../../core/models/editor.model';
import { FigureCards } from './figure-cards';

const PICTURE: Figure = {
  id: 's3f1',
  slide: 3,
  kind: 'picture',
  status: 'picture',
  versions: [{ key: 'original', label: 'Original', on_page: true }],
  can_new_picture: true,
  chart: null,
  size: 'large',
  place: 'auto',
  shown_place: 'left',
};

describe('FigureCards size and place', () => {
  // Row 252: in the picture editor the slide was hidden, and no button showed the current choice.
  it('shows the size and place the picture has, and where Auto put it', () => {
    const fixture = TestBed.createComponent(FigureCards);
    fixture.componentRef.setInput('figures', [PICTURE]);
    fixture.componentRef.setInput('places', true);
    const looks: unknown[] = [];
    fixture.componentInstance.look.subscribe((look) => looks.push(look));
    fixture.detectChanges();
    const button = (label: string) =>
      [...fixture.nativeElement.querySelectorAll('.look__option')].find(
        (b: HTMLButtonElement) => b.textContent!.trim() === label,
      ) as HTMLButtonElement;
    expect(button('Large').getAttribute('aria-pressed')).toBe('true');
    expect(button('Auto').getAttribute('aria-pressed')).toBe('true');
    expect(fixture.nativeElement.textContent).toContain('Auto put it on the left on this slide.');
    button('Large').click();
    button('Small').click();
    button('Below').click();
    expect(looks).toEqual([
      { figure: 's3f1', look: { size: 'small' } },
      { figure: 's3f1', look: { place: 'below' } },
    ]);
  });

  it('offers no place on a lecture, and nothing for an empty AI picture place', () => {
    const fixture = TestBed.createComponent(FigureCards);
    fixture.componentRef.setInput('figures', [PICTURE]);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Size');
    expect(fixture.nativeElement.textContent).not.toContain('Place');
    fixture.componentRef.setInput('figures', [
      {
        ...PICTURE,
        slot: true,
        versions: [{ key: 'original', label: 'No picture', on_page: true }],
      },
    ]);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.look')).toBeNull();
  });
});

describe('FigureCards versions', () => {
  // Row 302: a diagram too tall for a fixed slide could not be chosen, but looked like the others.
  it('greys out a version that can not be chosen', () => {
    const fixture = TestBed.createComponent(FigureCards);
    fixture.componentRef.setInput('figures', [
      {
        ...PICTURE,
        kind: 'flow',
        too_tall: true,
        versions: [
          { key: 'original', label: 'Original', on_page: true },
          { key: 'diagram', label: 'Diagram', on_page: false },
        ],
      },
    ]);
    fixture.detectChanges();
    const versions = [...fixture.nativeElement.querySelectorAll('.version')] as HTMLButtonElement[];
    const diagram = versions.find((b) => b.textContent!.includes('Diagram'))!;
    const original = versions.find((b) => b.textContent!.includes('Original'))!;
    expect(diagram.disabled).toBe(true);
    expect(diagram.classList.contains('version--blocked')).toBe(true);
    expect(original.classList.contains('version--blocked')).toBe(false);
  });
});
