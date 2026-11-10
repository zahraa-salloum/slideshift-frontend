import { Check } from '../../core/models/editor.model';
import { checkSummary, slidesText } from './editor-page';

const check = (status: Check['status']): Check => ({
  name: status,
  label: status,
  status,
  summary: '',
});

describe('editor helpers', () => {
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
});
