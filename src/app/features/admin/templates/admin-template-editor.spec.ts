import { AdminTemplate } from '../../../core/models/template.model';
import { generatorProblems, keyFromName, openingColors } from './admin-template-editor';
import { statusOf } from './admin-templates';

const template = (extra: Partial<AdminTemplate>): AdminTemplate => ({
  id: 'x',
  kind: 'slides',
  key: 'ribbon',
  name: 'Ribbon',
  description: '',
  css: '',
  built_in: false,
  published: false,
  changed_since_publish: false,
  check: null,
  default_in: [],
  ...extra,
});

describe('admin templates', () => {
  it('drops the generator problems once the CSS changes or a saved check is current', () => {
    const failed = {
      passed: false,
      problems: ['words are hard to read: "1"'],
      pages: 9,
      current: true,
    };
    expect(generatorProblems(failed, 'a{}', 'a{}', false)).toEqual(['words are hard to read: "1"']);
    expect(generatorProblems(failed, 'a{}', 'a{color:var(--text)}', false)).toEqual([]);
    expect(generatorProblems(failed, 'a{}', 'a{}', true)).toEqual([]);
    expect(generatorProblems({ ...failed, passed: true }, 'a{}', 'a{}', false)).toEqual([]);
    expect(generatorProblems(null, '', '', false)).toEqual([]);
  });

  it('opens in the colours lecturers see it in (row 287)', () => {
    const vanguard = ['#d8c4b6', '#3e5879', '#f5efe7', '#213555'];
    expect(openingColors(template({ colors: vanguard }))).toEqual(vanguard);
    expect(openingColors(template({ colors: null }))).toEqual([
      '#0b6e85',
      '#4f9eaf',
      '#000000',
      '#ffffff',
    ]);
  });

  it('suggests an id from the name', () => {
    expect(keyFromName('Ribbon Slides')).toBe('ribbon-slides');
    expect(keyFromName('  Café  Notes! ')).toBe('cafe-notes');
    expect(keyFromName('2026 look')).toBe('t-2026-look');
    expect(keyFromName('!!!')).toBe('');
  });

  it('says where a template stands', () => {
    expect(statusOf(template({ built_in: true })).label).toBe('Built in');
    expect(statusOf(template({})).label).toBe('Draft');
    expect(statusOf(template({ published: true })).label).toBe('Published');
    expect(statusOf(template({ published: true, changed_since_publish: true })).label).toBe(
      'Published · changes not published',
    );
  });
});
