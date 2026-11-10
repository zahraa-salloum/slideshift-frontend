import { Run } from '../../core/models/wizard.model';
import { timeLeft } from './run-progress';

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
