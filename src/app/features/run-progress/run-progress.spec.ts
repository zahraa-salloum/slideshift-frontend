import { Run } from '../../core/models/wizard.model';
import {
  figurePhase,
  lessonPhases,
  planSlidesPhase,
  runPercent,
  timeTaken,
  videoPhases,
} from './run-progress';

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

describe('timeTaken', () => {
  const now = Date.parse('2026-11-10T10:10:00Z');

  // No estimate of the time left, for slides or videos: it said 122 minutes for two short chapters.
  it('says how long the run has gone, then how long it took', () => {
    expect(timeTaken(run(10, 40, 5), now)).toBe('Running for 5 minutes');
    expect(timeTaken(run(1, 40, 0.2), now)).toBe('Running for less than a minute');
    expect(timeTaken({ ...run(40, 40, 5), finished_at: '2026-11-10T10:10:00Z' }, now)).toBe(
      'Took 5 minutes',
    );
  });

  it('says nothing before the run starts', () => {
    expect(timeTaken(run(0, 40, null), now)).toBeNull();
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

describe('figurePhase', () => {
  // Row 313: the figures were read first, but it showed under "Plan the lecture".
  it('shows reading the figures as its own step before planning', () => {
    const reading: Run = { ...run(0, 1, 2), figures: { done: 4, total: 40 } };
    const steps = lessonPhases(reading);
    expect(steps.map((s) => s.title)).toEqual([
      'Read the deck',
      'Read the figures',
      'Plan the lecture',
      'Check the page',
    ]);
    expect(steps[1].state).toBe('working');
    expect(steps[1].detail).toContain('4 of 40 read');
    expect(steps[2].state).toBe('waiting');
  });

  it('is done once every figure is read, and absent when none are read', () => {
    const read = lessonPhases({ ...run(0, 1, 2), figures: { done: 40, total: 40 } });
    expect(read[1].state).toBe('done');
    expect(figurePhase(run(0, 1, 2))).toEqual([]);
  });
});

describe('video mode', () => {
  const chapter = (
    number: number,
    state: 'waiting' | 'working' | 'pass' | 'review' | 'fail',
    stage = '',
  ) => ({
    number,
    title: `Chapter ${number}`,
    first: number * 10 - 9,
    last: number * 10,
    state,
    stage: stage as '' | 'plan' | 'script' | 'voice' | 'animation' | 'video' | 'done',
  });

  it('shows one row per chapter with the step it is on', () => {
    const r = {
      ...run(1, 3, 2),
      video: {
        chapters: [chapter(1, 'review'), chapter(2, 'working', 'animation'), chapter(3, 'waiting')],
      },
    };
    const phases = videoPhases(r);
    expect(phases.map((p) => p.state)).toEqual(['done', 'working', 'waiting']);
    expect(phases[0].detail).toContain('explanation waits for your approval');
    expect(phases[1].detail).toContain('animating it');
  });

  it('counts a chapter in hand by its steps, not only finished chapters', () => {
    const r = {
      ...run(0, 2, 2),
      video: { chapters: [chapter(1, 'pass'), chapter(2, 'working', 'voice')] },
    };
    expect(runPercent(r)).toBe(70);
  });

  it('waits for the chapters before any is known', () => {
    expect(videoPhases({ ...run(0, 1, null), status: 'queued' })[0].detail).toBe(
      'Waiting for a free worker',
    );
  });
});

describe('planSlidesPhase', () => {
  // Row 317: in slides mode "Plan the slides" also showed "Reading figure 18 of 187".
  const slides = Array(3).fill({}) as Run['slides'];
  it('waits while the figures are read', () => {
    const reading: Run = {
      ...run(0, 1, 2),
      slides,
      message: 'Reading figure 18 of 187 (s21f1)',
      figures: { done: 17, total: 187 },
    };
    expect(planSlidesPhase(reading)).toEqual({
      title: 'Plan the slides',
      detail: 'After the figures',
      state: 'waiting',
    });
  });
  it('works with its own message once the figures are read', () => {
    const planning: Run = {
      ...run(0, 1, 2),
      slides,
      message: 'Planning the slides',
      figures: { done: 187, total: 187 },
    };
    expect(planSlidesPhase(planning)).toEqual({
      title: 'Plan the slides',
      detail: 'Planning the slides',
      state: 'working',
    });
  });
});
