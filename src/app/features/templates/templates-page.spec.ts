import { templateName } from '../../core/models/template.model';
import { colorsFromQuery, defaultColourChoice } from './template-preview';
import { defaultLine } from './templates-page';

describe('templates', () => {
  it('says which courses use a template', () => {
    expect(defaultLine([])).toBe('Not used as a default yet');
    expect(defaultLine(['CMPS 200'])).toBe('Default in CMPS 200');
    expect(defaultLine(['CMPS 200', 'CMPS 211', 'EECE 455'])).toBe(
      'Default in CMPS 200, CMPS 211 and EECE 455',
    );
  });

  it('reads four colours from a preview link, and nothing else', () => {
    expect(colorsFromQuery('#8b1a3a,#d4a055,#1f1f1f,#ffffff')).toEqual([
      '#8b1a3a',
      '#d4a055',
      '#1f1f1f',
      '#ffffff',
    ]);
    expect(colorsFromQuery('#8b1a3a,#d4a055')).toBeNull();
    expect(colorsFromQuery('red,#d4a055,#1f1f1f,#ffffff')).toBeNull();
    expect(colorsFromQuery(null)).toBeNull();
  });

  it('opens a preview in the palette saved with the template, unless a link gives colours', () => {
    const saved = ['#0f766e', '#f59e0b', '#1f2937', '#ffffff'];
    expect(defaultColourChoice(false, saved, 'course-1')).toBe('template');
    expect(defaultColourChoice(true, saved, 'course-1')).toBe('link');
    expect(defaultColourChoice(false, null, 'course-1')).toBe('course-1');
    expect(defaultColourChoice(false, null, null)).toBe('slideshift');
  });

  it('names a template from the list, or from its id', () => {
    const list = [
      { id: 'horizon', kind: 'slides' as const, name: 'Horizon', description: '', default_in: [] },
    ];
    expect(templateName('horizon', list)).toBe('Horizon');
    expect(templateName('studio', [])).toBe('Studio');
  });
});
