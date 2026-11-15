import { currentTerm, upcomingYears } from './new-course-dialog';

describe('course term and year', () => {
  it('starts at the term of today', () => {
    expect(currentTerm(new Date(2026, 10, 10))).toBe('Fall');
    expect(currentTerm(new Date(2027, 1, 1))).toBe('Spring');
    expect(currentTerm(new Date(2027, 6, 1))).toBe('Summer');
  });

  it('offers this year and the next five', () => {
    expect(upcomingYears(new Date(2026, 10, 10))).toEqual([2026, 2027, 2028, 2029, 2030, 2031]);
  });
});
