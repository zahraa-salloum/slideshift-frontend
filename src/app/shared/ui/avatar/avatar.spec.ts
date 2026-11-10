import { initialsOf } from './avatar';

describe('initialsOf', () => {
  it('uses the first and last name', () => {
    expect(initialsOf('Zahraa Salloum')).toBe('ZS');
    expect(initialsOf('Razan Al Moughrabi')).toBe('RM');
    expect(initialsOf('  demo ')).toBe('D');
    expect(initialsOf('')).toBe('?');
  });
});
