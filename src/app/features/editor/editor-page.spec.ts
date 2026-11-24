import { Check, EditorItem, Figure } from '../../core/models/editor.model';
import { sketchOf } from '../../shared/ui/screen-sketch/screen-sketch';
import {
  THANK_YOU_KEY,
  TITLE_KEY,
  checkSummary,
  downloadName,
  figuresOf,
  screensText,
  shownRow,
  slidesText,
  thankYouRow,
  titleRow,
} from './editor-page';

const check = (status: Check['status']): Check => ({
  name: status,
  label: status,
  status,
  summary: '',
});

describe('editor helpers', () => {
  it('shows a proposed change on the slide it is for (row 334)', () => {
    const rows = ['7', '8', '9'].map((key) => ({ key, number: Number(key) }) as EditorItem);
    expect(shownRow(rows, '8', '9')?.key).toBe('9');
    expect(shownRow(rows, '8', null)?.key).toBe('8');
    expect(shownRow(rows, '8', 's4')?.key).toBe('8'); // a target that is no row
    expect(shownRow(rows, null)?.key).toBe('7');
    expect(shownRow([], '8', '9')).toBeNull();
  });

  it('names the source slides', () => {
    expect(slidesText([])).toBe('');
    expect(slidesText([6])).toBe('slide 6');
    expect(slidesText([5, 4])).toBe('slides 4 to 5');
  });

  it('summarises checks like the design', () => {
    expect(checkSummary([check('pass'), check('pass')])).toBe('2 passed');
    expect(checkSummary([check('pass'), check('warn')])).toBe('1 passed · 1 warning');
    expect(checkSummary([check('fail'), check('warn'), check('warn')])).toBe(
      '0 passed · 2 warnings · 1 failed',
    );
  });

  it('names the screens a section of a lecture takes', () => {
    const item = (number: number, screens?: number[]) => ({ number, screens }) as EditorItem;
    expect(screensText(item(4))).toBe('4');
    expect(screensText(item(20, [20]))).toBe('20');
    expect(screensText(item(73, [73, 74, 75, 76, 77]))).toBe('73–77');
  });

  it('sketches a screen by its component', () => {
    expect(sketchOf('flip_cards')).toBe('boxes');
    expect(sketchOf('table')).toBe('grid');
    expect(sketchOf('figure')).toBe('figure');
    expect(sketchOf('key_points')).toBe('lines');
  });

  it('lists the title screen first, as screen 1', () => {
    const row = titleRow();
    expect([row.key, row.number, screensText(row), row.state]).toEqual([TITLE_KEY, 1, '1', 'pass']);
    expect(titleRow('review').state).toBe('review');
  });

  it('lists the Thank you slide last, after the slides, as the downloads end (row 237)', () => {
    const row = thankYouRow(26);
    expect([row.key, row.number, screensText(row), row.title, row.state]).toEqual([
      THANK_YOU_KEY,
      26,
      '26',
      'Thank you',
      'pass',
    ]);
    expect(row.texts ?? []).toEqual([]);
  });

  it('names a download after the course, then the project', () => {
    expect(downloadName('EECE455/632', 'Chapter 1 - Interactive', undefined, 'html')).toBe(
      'EECE455-632 - Chapter 1 - Interactive.html',
    );
    expect(downloadName('CMPS 200', 'Week 3: Loops?', 4, 'pdf')).toBe(
      'CMPS 200 - Week 3 Loops - slide 4.pdf',
    );
    expect(downloadName('', '', undefined, 'pptx')).toBe('SlideShift.pptx');
  });

  it('lists a creative AI picture only on the new slide that holds it', () => {
    const fig = (id: string, slide: number, slot = false) => ({ id, slide, slot }) as Figure;
    const slide2 = {
      figure_ids: ['s2a1'],
      source_slides: [2, 3, 4, 5, 6],
    } as unknown as EditorItem;
    const all = [fig('s2a1', 2, true), fig('s6a1', 6, true), fig('s5f1', 5)];
    expect(figuresOf(slide2, all, false).map((f) => f.id)).toEqual(['s2a1', 's5f1']);
  });
});
