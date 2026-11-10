import { upcomingTerms } from './new-course-dialog';

describe('upcomingTerms', () => {
  it('starts at the current term and rolls into next year', () => {
    expect(upcomingTerms(new Date(2026, 10, 10))).toEqual([
      'Fall 2026',
      'Spring 2027',
      'Summer 2027',
    ]);
    expect(upcomingTerms(new Date(2027, 1, 1))).toEqual([
      'Spring 2027',
      'Summer 2027',
      'Fall 2027',
    ]);
  });
});
