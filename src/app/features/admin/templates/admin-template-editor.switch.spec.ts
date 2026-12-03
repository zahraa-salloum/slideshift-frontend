import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { AdminTemplateEditor } from './admin-template-editor';

/**
 * Regression: CSS generated or typed for slides stayed in the editor after switching to Lesson,
 * so a slide look was about to be saved as a lesson template. Each kind keeps its own draft.
 */
describe('AdminTemplateEditor kind switch', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
  });

  function setup() {
    const fixture = TestBed.createComponent(AdminTemplateEditor);
    fixture.detectChanges();
    const page = fixture.nativeElement as HTMLElement;
    const css = () => page.querySelector<HTMLTextAreaElement>('textarea[spellcheck="false"]')!;
    const name = () => page.querySelector<HTMLInputElement>('.fields input')!;
    const kind = (label: string) =>
      [...page.querySelectorAll<HTMLButtonElement>('.seg button')].find(
        (b) => b.textContent?.trim() === label,
      )!;
    const type = (field: HTMLInputElement | HTMLTextAreaElement, value: string) => {
      field.value = value;
      field.dispatchEvent(new Event('input'));
      fixture.detectChanges();
    };
    const click = (label: string) => {
      kind(label).click();
      fixture.detectChanges();
    };
    return { css, name, type, click };
  }

  it('empties the fields for the other kind and brings each draft back', () => {
    const { css, name, type, click } = setup();
    type(name(), 'Ribbon');
    type(css(), '.content>h1{color:var(--primary)}');

    click('Lesson');
    expect(css().value).toBe('');
    expect(name().value).toBe('');

    type(css(), '.hero{border-radius:8px}');
    click('Slides');
    expect(css().value).toBe('.content>h1{color:var(--primary)}');
    expect(name().value).toBe('Ribbon');

    click('Lesson');
    expect(css().value).toBe('.hero{border-radius:8px}');
  });
});

describe('AdminTemplateEditor preview while switching kind', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
  });

  it('never draws the slide pages in the lesson frame, and shows it is updating', async () => {
    const http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(AdminTemplateEditor);
    fixture.detectChanges();
    const page = fixture.nativeElement as HTMLElement;
    const settle = async () => {
      await new Promise((r) => setTimeout(r, 450));
      fixture.detectChanges();
    };

    await settle();
    http
      .expectOne((r) => r.url.includes('preview'))
      .flush([{ key: 'title', label: 'Title', html: '<p>slide</p>' }]);
    fixture.detectChanges();
    expect(page.querySelectorAll('.slides li').length).toBe(1);
    expect(page.querySelector('.stage__working')).toBeNull();

    [...page.querySelectorAll<HTMLButtonElement>('.seg button')]
      .find((b) => b.textContent?.trim() === 'Lesson')!
      .click();
    fixture.detectChanges();
    // The slide page is not drawn as the lesson, and the loader shows until the lesson arrives.
    expect(page.querySelector('.lesson')).toBeNull();
    expect(page.querySelector('.stage__empty')).not.toBeNull();
    expect(page.querySelector('.stage__working')?.textContent).toContain('Updating the preview');

    await settle();
    http
      .expectOne((r) => r.url.includes('preview'))
      .flush([{ key: 'lesson', label: 'Lesson', html: '<p>lesson</p>' }]);
    fixture.detectChanges();
    expect(page.querySelector('.lesson')).not.toBeNull();
    expect(page.querySelector('.stage__working')).toBeNull();
  });
});

/** Row 265: a failed check said "can not publish" in grey while a green box said "Checked". */
describe('AdminTemplateEditor failed check', () => {
  it('shows every problem in one warning, and no green Checked', () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    const fixture = TestBed.createComponent(AdminTemplateEditor);
    const editor = fixture.componentInstance as unknown as {
      take(t: unknown): void;
      notice: { set(v: string | null): void };
    };
    editor.take({
      id: 'x',
      kind: 'slides',
      key: 'origami_fold',
      name: 'Origami',
      description: '',
      css: '.cover{}',
      built_in: false,
      published: false,
      changed_since_publish: false,
      default_in: [],
      check: {
        passed: false,
        current: true,
        pages: 24,
        problems: ['Title slide: footer hard to read', 'Title slide: page number hard to read'],
      },
    });
    fixture.detectChanges();
    const page = fixture.nativeElement as HTMLElement;
    const warning = page.querySelector('ss-alert[tone="warning"]')!;
    expect(warning.textContent).toContain('the check found 2 problems');
    expect(warning.querySelectorAll('li').length).toBe(2);
    expect(page.querySelector('ss-alert[tone="success"]')).toBeNull();
    expect(page.querySelector('.publish-note')).toBeNull();
  });
});
