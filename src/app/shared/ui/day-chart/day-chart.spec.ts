import { monthDays } from './day-chart';
import { limitTone } from '../meter/meter';

describe('monthDays', () => {
  it('lists every day of the month', () => {
    expect(monthDays('2026-11')).toHaveLength(30);
    expect(monthDays('2026-11')[0]).toBe('2026-11-01');
    expect(monthDays('2026-12').at(-1)).toBe('2026-12-31');
    expect(monthDays('2028-02')).toHaveLength(29);
  });
});

describe('limitTone', () => {
  it('turns amber near the limit and red at it', () => {
    expect(limitTone(7.4, 20)).toBe('brand');
    expect(limitTone(19.1, 20)).toBe('warn');
    expect(limitTone(20, 20)).toBe('error');
    expect(limitTone(1, 0)).toBe('error');
  });
});
