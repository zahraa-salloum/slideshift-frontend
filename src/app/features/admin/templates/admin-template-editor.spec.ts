import { AdminTemplate } from '../../../core/models/template.model';
import { keyFromName } from './admin-template-editor';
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
