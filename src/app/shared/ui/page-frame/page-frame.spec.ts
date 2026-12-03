import { TestBed } from '@angular/core/testing';

import { PageFrame } from './page-frame';

describe('PageFrame', () => {
  async function render(src: string): Promise<HTMLElement> {
    const fixture = TestBed.createComponent(PageFrame);
    fixture.componentRef.setInput('src', src);
    fixture.componentRef.setInput('label', 'Slide 1');
    await fixture.whenStable();
    return fixture.nativeElement as HTMLElement;
  }

  it('loads API pages in a sandbox without same origin rights', async () => {
    const frame = (await render('/api/v1/projects/p/pages/slide-1?token=t')).querySelector(
      'iframe',
    );
    expect(frame?.getAttribute('sandbox')).toBe('allow-scripts');
    expect(frame?.getAttribute('title')).toBe('Slide 1');
  });

  it('refuses anything that is not one of our API pages', async () => {
    for (const src of [
      'https://evil.example/x',
      'javascript:alert(1)',
      '//evil.example',
      'data:text/html,hi',
    ]) {
      expect((await render(src)).querySelector('iframe')).toBeNull();
    }
  });

  it('keeps the existing iframe size by default', async () => {
    const frame = (await render('/api/v1/projects/p/pages/slide-1?token=t')).querySelector(
      'iframe',
    );
    expect(frame?.style.width).toBe('1280px');
    expect(frame?.style.transform).toBe('scale(1)');
  });
});
