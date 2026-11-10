import {
  duration,
  lastSeen,
  monthLabel,
  parseLimit,
  percent,
  thisMonth,
  tokens,
  when,
} from './admin-format';

describe('admin formatting', () => {
  it('names months', () => {
    expect(monthLabel('2026-11')).toBe('November 2026');
    expect(monthLabel('2027-01')).toBe('January 2027');
    expect(monthLabel('nonsense')).toBe('nonsense');
    expect(thisMonth(new Date(Date.UTC(2026, 10, 30, 23)))).toBe('2026-11');
  });

  it('writes durations', () => {
    expect(duration(42)).toBe('42 s');
    expect(duration(90)).toBe('2 min');
    expect(duration(192, true)).toBe('3 min 12 s');
    expect(duration(180, true)).toBe('3 min');
    expect(duration(null)).toBe('');
  });

  it('shortens token counts', () => {
    expect(tokens(950)).toBe('950');
    expect(tokens(21_900)).toBe('21.9k');
    expect(tokens(41_200)).toBe('41.2k');
    expect(tokens(182_400)).toBe('182k');
    expect(tokens(5_000)).toBe('5k');
  });

  it('says when a run started', () => {
    const now = new Date(2026, 10, 8, 12, 0);
    expect(when(new Date(2026, 10, 8, 11, 58).toISOString(), now)).toBe('Just now');
    expect(when(new Date(2026, 10, 8, 10, 42).toISOString(), now)).toBe('Today 10:42');
    expect(when(new Date(2026, 10, 7, 9, 0).toISOString(), now)).toBe('Yesterday');
    expect(when(new Date(2026, 10, 6, 9, 0).toISOString(), now)).toBe('6 Nov');
  });

  it('says when an error was last seen', () => {
    const now = new Date('2026-11-10T12:00:00Z');
    expect(lastSeen('2026-11-10T10:00:00Z', now)).toBe('2 hours ago');
    expect(lastSeen('2026-11-09T22:00:00Z', now)).toBe('Today');
    expect(lastSeen('2026-11-09T06:00:00Z', now)).toBe('Yesterday');
    expect(lastSeen('2026-11-05T12:00:00Z', now)).toBe('5 days ago');
    expect(lastSeen('2026-11-01T12:00:00Z', now)).toBe('1 week ago');
    expect(lastSeen(null, now)).toBe('');
  });

  it('writes shares as percent', () => {
    expect(percent(0.94)).toBe('94%');
    expect(percent(0.8125)).toBe('81%');
  });
});

describe('parseLimit', () => {
  it('reads amounts the way an admin types them', () => {
    expect(parseLimit('30')).toBe('30.00');
    expect(parseLimit(' $30.5 ')).toBe('30.50');
    expect(parseLimit('1,000')).toBe('1000.00');
  });

  it('refuses what the API would refuse', () => {
    for (const bad of ['', '0', '-5', '12.345', '10001', 'abc', '1e3', '30$']) {
      expect(parseLimit(bad)).toBeNull();
    }
  });
});
