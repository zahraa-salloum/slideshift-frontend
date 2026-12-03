import { VideoAiText, VideoCheck } from '../../core/models/video.model';
import { clock, isAiPicture, orderedChecks } from './video-page';

const check = (name: string, status: string): VideoCheck => ({
  name,
  label: name,
  status,
  summary: '',
  findings: [],
});
const text = (t: string): VideoAiText => ({ id: t, beat: 1, text: t, approved: false });

describe('video page', () => {
  it('lists the checks that need a look first (R57)', () => {
    const order = orderedChecks([
      check('a', 'pass'),
      check('b', 'warn'),
      check('c', 'fail'),
      check('d', 'skipped'),
    ]);
    expect(order.map((c) => c.name)).toEqual(['c', 'b', 'a', 'd']);
  });

  it('tells AI pictures to approve from explanations', () => {
    expect(isAiPicture(text('AI generated image: Course Introduction'))).toBe(true);
    expect(isAiPicture(text('Unlike a calculator script, an agent figures out the steps.'))).toBe(
      false,
    );
  });

  it('shows lengths as minutes and seconds', () => {
    expect(clock(65)).toBe('1:05');
    expect(clock(null)).toBe('');
  });
});
