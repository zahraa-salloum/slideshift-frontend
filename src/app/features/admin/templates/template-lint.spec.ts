import { lintTemplate } from './template-lint';

describe('lintTemplate', () => {
  it('passes a template that keeps the rules', () => {
    const css = `.strip{display:none}
.content>h1{background:var(--primary);color:var(--background)}
ul li::before{content:"";border-radius:50%}
ol>li::before{content:counter(step)}
.nav #next::after{content:"\\00a0\\2192"}`;
    expect(lintTemplate(css, 'slides')).toEqual([]);
  });

  it('names each kind of rule break', () => {
    const css = `.callout{visibility:hidden}
.content>h1{color:white;font-family:Comic Sans}
ul li::before{content:"Hi"}
th{background:#ff0000 !important}`;
    const found = lintTemplate(css, 'slides').join(' ');
    expect(found).toContain('colour code');
    expect(found).toContain('"white"');
    expect(found).toContain('font-family');
    expect(found).toContain('!important');
    expect(found).toContain('"Hi"');
    expect(found).toContain('.callout');
  });

  it('does not mistake layout properties for added words', () => {
    const css = '.cols{justify-content:flex-start;align-content:center}';
    expect(lintTemplate(css, 'slides')).toEqual([]);
  });

  it('allows a fixed navigation only in a lecture', () => {
    const css = '.slides.js .nav{position:fixed}';
    expect(lintTemplate(css, 'lesson')).toEqual([]);
    expect(lintTemplate(css, 'slides')).toContain('position:fixed is not allowed on slides.');
  });

  it('lets an empty decoration be hidden wherever it is, as the server does', () => {
    // Row 224: ".hero .rule" was refused, so the template could not be published.
    expect(lintTemplate('.hero .rule{display:none}', 'lesson')).toEqual([]);
    expect(lintTemplate('.hero h1{display:none}', 'lesson')).toEqual([
      'Hidden, but it can hold words: .hero h1.',
    ]);
  });
});
