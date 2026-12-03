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

  it('offers no crop or background for an empty AI picture place (row 253)', async () => {
    const { TestBed } = await import('@angular/core/testing');
    const { provideHttpClient } = await import('@angular/common/http');
    const { FigureEditor } = await import('./figure-editor');
    TestBed.configureTestingModule({ providers: [provideHttpClient()] });
    const fixture = TestBed.createComponent(FigureEditor);
    fixture.componentRef.setInput('figure', {
      id: 's2a1',
      slide: 2,
      kind: 'picture',
      status: 'waiting',
      versions: [{ key: 'original', label: 'No picture', on_page: true }],
      can_new_picture: true,
      chart: null,
      slot: true,
    });
    fixture.componentRef.setInput('urlFor', () => () => '');
    fixture.detectChanges();
    const text = fixture.nativeElement.textContent;
    expect(text).not.toContain('Remove background');
    expect(text).not.toContain('Crop');
    // Row 262: an empty place is an AI picture of the slide, not Figure 0 with an original.
    expect(text).toContain('AI picture · slide 2');
    expect(text).not.toContain('Figure 0');
    expect(text).not.toContain('original picture as a reference');
  });

  it('cuts the figure again from the original slide, and a cut is not called AI (row 347)', async () => {
    // A bad cut could only be made smaller: the crop box sat inside the cut picture.
    const { TestBed } = await import('@angular/core/testing');
    const { provideHttpClient } = await import('@angular/common/http');
    const { FigureEditor } = await import('./figure-editor');
    TestBed.configureTestingModule({ providers: [provideHttpClient()] });
    const fixture = TestBed.createComponent(FigureEditor);
    const figure = {
      id: 's3f1',
      slide: 3,
      kind: 'picture',
      status: 'picture',
      versions: [
        { key: 'original', label: 'Original', on_page: false },
        { key: 'image:s3f1_0123abcd.png', label: 'Cut', on_page: true, cut: true },
      ],
      can_new_picture: true,
      can_cut: true,
      chart: null,
    };
    fixture.componentRef.setInput('figure', figure);
    fixture.componentRef.setInput('urlFor', () => () => 'figure.png');
    fixture.componentRef.setInput('slideUrl', 'slide-3.png');
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement;
    expect(el.textContent).not.toContain('AI generated image');
    const cutButton = [...el.querySelectorAll('button')].find((b) =>
      b.textContent?.includes('Cut from the slide'),
    );
    expect(cutButton).toBeTruthy();
    const boxes: number[][] = [];
    fixture.componentInstance.recut.subscribe((box) => boxes.push(box));
    cutButton!.click();
    fixture.detectChanges();
    expect(el.querySelector('ss-crop-box img')?.getAttribute('src')).toBe('slide-3.png');
    [...el.querySelectorAll('button')].find((b) => b.textContent?.includes('Save cut'))!.click();
    expect(boxes).toEqual([[0.1, 0.1, 0.9, 0.9]]);
    // Without the slide picture, or for a figure with no slide, nothing is offered.
    fixture.componentRef.setInput('figure', { ...figure, can_cut: false });
    fixture.detectChanges();
    expect(el.textContent).not.toContain('Cut from the slide');
  });
});
