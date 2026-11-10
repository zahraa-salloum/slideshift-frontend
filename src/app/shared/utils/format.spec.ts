import { formatMoney, formatResetDate, plural, timeAgo } from './format';

describe('format helpers', () => {
  it('formats money like the design', () => {
    expect(formatMoney('7.40')).toBe('$7.40');
    expect(formatMoney('20.00')).toBe('$20');
    expect(formatMoney('0')).toBe('$0');
    expect(formatMoney('oops')).toBe('$0');
  });

  it('formats the reset date without a time zone shift', () => {
    expect(formatResetDate('2026-12-01')).toBe('1 December');
  });

  it('describes how long ago', () => {
    const now = new Date('2026-11-10T12:00:00Z');
    const ago = (ms: number) => timeAgo(new Date(now.getTime() - ms).toISOString(), now);
    expect(ago(5 * 60_000)).toBe('5 min ago');
    expect(ago(2 * 3_600_000)).toBe('2h ago');
    expect(ago(30 * 3_600_000)).toBe('yesterday');
    expect(ago(3 * 86_400_000)).toBe('3 days ago');
    expect(ago(8 * 86_400_000)).toBe('last week');
    expect(ago(15 * 86_400_000)).toBe('2 weeks ago');
    expect(ago(40 * 86_400_000)).toBe('last month');
  });

  it('pluralises', () => {
    expect(plural(1, 'project')).toBe('1 project');
    expect(plural(3, 'project')).toBe('3 projects');
  });
});
