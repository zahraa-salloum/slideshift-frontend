import { Run } from '../../core/models/wizard.model';
import { lessonPhases, runPercent, timeLeft } from './run-progress';

const run = (done: number, total: number, startedMinutesAgo: number | null): Run => ({
  id: 'r',
  project_id: 'p',
  status: 'running',
  done,
  total,
  message: '',
  slides: [],
  passed: 0,
  review: 0,
  failed: 0,
  cost_usd: '0.00',
  error: '',
  created_at: '2026-11-10T10:00:00Z',
  started_at:
    startedMinutesAgo === null
      ? null
      : new Date(Date.parse('2026-11-10T10:10:00Z') - startedMinutesAgo * 60_000).toISOString(),
  finished_at: null,
});

describe('runPercent', () => {
  it('stays below 100% until the run is done, while the AI pictures are made (row 246)', () => {
    expect(runPercent(run(25, 25, 2))).toBe(99);
    expect(runPercent(run(10, 40, 2))).toBe(25);
    expect(runPercent({ ...run(25, 25, 2), status: 'done' })).toBe(100);
  });
});

describe('timeLeft', () => {
  const now = Date.parse('2026-11-10T10:10:00Z');

  it('estimates from the pace so far', () => {
    expect(timeLeft(run(10, 40, 2), now)).toBe('About 6 minutes left');
    expect(timeLeft(run(39, 40, 4), now)).toBe('About a minute left');
  });

  it('says nothing before the first slide or after the last', () => {
    expect(timeLeft(run(0, 40, 2), now)).toBeNull();
    expect(timeLeft(run(40, 40, 2), now)).toBeNull();
    expect(timeLeft(run(5, 40, null), now)).toBeNull();
  });
});

describe('lessonPhases', () => {
  // Row 211: a lecture showed the steps of slides, and nothing moved while its parts were planned.
  const lecture = (lesson: Run['lesson'], status: Run['status'] = 'running'): Run => ({
    ...run(0, 1, 2),
    status,
    lesson,
  });

  it('follows the parts of a lecture', () => {
    const steps = lessonPhases(lecture({ parts: 5, done: 2, part: 3, stage: 'repair' }));
    expect(steps.map((s) => s.title)).toEqual([
      'Read the deck',
      'Plan the lecture, part by part',
      'Join the parts and check the page',
    ]);
    expect(steps[1]).toEqual(
      expect.objectContaining({
        detail: 'Part 3 of 5: repairing what failed · 2 of 5 done',
        state: 'working',
      }),
    );
    expect(steps[2].state).toBe('waiting');
  });

  it('checks the joined page last', () => {
    const steps = lessonPhases(lecture({ parts: 5, done: 5, part: 5, stage: 'join' }));
    expect(steps[1].state).toBe('done');
    expect(steps[2].state).toBe('working');
    expect(steps[2].detail).toContain('5 parts joined into one page');
  });

  it('has one plan step for a short lecture', () => {
    const steps = lessonPhases(lecture({ parts: 1, done: 0, part: 1, stage: 'plan' }));
    expect(steps[1]).toEqual(
      expect.objectContaining({ title: 'Plan the lecture', detail: 'Planning' }),
    );
    expect(steps[2].title).toBe('Check the page');
  });
});
