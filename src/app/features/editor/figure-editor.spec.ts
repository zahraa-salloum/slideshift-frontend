import { parseValue, pictureStyles, toggleStyle, withDraft } from './figure-editor';

describe('parseValue', () => {
  it('reads numbers people type', () => {
    expect(parseValue('120')).toBe(120);
    expect(parseValue(' 1,250.5 ')).toBe(1250.5);
    expect(parseValue('-3')).toBe(-3);
  });

  it('treats an empty box as a gap', () => {
    expect(parseValue('')).toBeNull();
    expect(parseValue('   ')).toBeNull();
  });

  it('refuses what is not a number', () => {
    expect(parseValue('many')).toBeUndefined();
    expect(parseValue('12abc')).toBeUndefined();
    expect(parseValue('Infinity')).toBeUndefined();
  });
});

describe('new picture prompt helpers', () => {
  it('adds a style once and takes it out on a second click', () => {
    const flat = pictureStyles('')[0].text;
    const once = toggleStyle('A triangle.', flat);
    expect(once).toBe(`A triangle. ${flat}`);
    expect(toggleStyle(once, flat)).toBe('A triangle.');
  });

  it('names the course colours only when there are some', () => {
    expect(pictureStyles('').some((s) => s.label === 'Slide colours')).toBe(false);
    const colours = pictureStyles('teal and blue').find((s) => s.label === 'Slide colours');
    expect(colours?.text).toBe('Use mostly teal and blue colours.');
  });

  it('puts a draft under the words already written, within the limit', () => {
    expect(withDraft('', 'A triangle.')).toBe('A triangle.');
    expect(withDraft('Make it blue.', 'A triangle.')).toBe('Make it blue.\n\nA triangle.');
    expect(withDraft('x'.repeat(990), 'A triangle.', 1000).length).toBe(1000);
  });
});

describe('FigureEditor errors', () => {
  it('shows why Remove background was refused in the editor, under its buttons', async () => {
    // Row 240: the message was on the page behind the editor, seen only after closing it.
    const { TestBed } = await import('@angular/core/testing');
    const { provideHttpClient } = await import('@angular/common/http');
    const { FigureEditor } = await import('./figure-editor');
    TestBed.configureTestingModule({ providers: [provideHttpClient()] });
    const fixture = TestBed.createComponent(FigureEditor);
    fixture.componentRef.setInput('figure', {
      id: 's3f1',
      slide: 3,
      kind: 'picture',
      status: 'kept',
      versions: [{ key: 'original', label: 'Original', on_page: true }],
      can_new_picture: false,
      chart: null,
    });
    fixture.componentRef.setInput('urlFor', () => () => '');
    fixture.componentRef.setInput('error', 'The picture has no single background colour.');
    fixture.detectChanges();
    const alert = fixture.nativeElement.querySelector('ss-alert');
    expect(alert?.textContent).toContain('no single background colour');
    expect(fixture.nativeElement.textContent).toContain('Remove background');
  });

  it('sizes a picture and places it on a slide, and offers no place on a lecture (row 248)', async () => {
    const { TestBed } = await import('@angular/core/testing');
    const { provideHttpClient } = await import('@angular/common/http');
    const { FigureEditor } = await import('./figure-editor');
    TestBed.configureTestingModule({ providers: [provideHttpClient()] });
    const fixture = TestBed.createComponent(FigureEditor);
    fixture.componentRef.setInput('figure', {
      id: 's3f1',
      slide: 3,
      kind: 'picture',
      status: 'kept',
      versions: [{ key: 'original', label: 'Original', on_page: true }],
      can_new_picture: false,
      chart: null,
      size: 'large',
    });
    fixture.componentRef.setInput('urlFor', () => () => '');
    fixture.componentRef.setInput('places', true);
    const looks: unknown[] = [];
    fixture.componentInstance.look.subscribe((look) => looks.push(look));
    fixture.detectChanges();
    const button = (label: string) =>
      [...fixture.nativeElement.querySelectorAll('button')].find(
        (b: HTMLButtonElement) => b.textContent!.trim() === label,
      ) as HTMLButtonElement;
    button('Large').click();
    button('Small').click();
    button('Left').click();
    expect(looks).toEqual([{ size: 'small' }, { place: 'left' }]);
    fixture.componentRef.setInput('places', false);
    fixture.detectChanges();
    expect(button('Left')).toBeUndefined();
  });
});
