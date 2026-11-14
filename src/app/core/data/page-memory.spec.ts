import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { AuthService } from '../auth/auth.service';
import { PageMemory } from './page-memory';

describe('PageMemory', () => {
  const user = signal<{ id: string } | null>({ id: 'a' });
  let memory: PageMemory;

  beforeEach(() => {
    user.set({ id: 'a' });
    TestBed.configureTestingModule({
      providers: [{ provide: AuthService, useValue: { user } }],
    });
    memory = TestBed.inject(PageMemory);
    TestBed.tick();
  });

  it('gives back what a page remembered, and forgets on null', () => {
    expect(memory.recall('usage')).toBeNull();
    memory.remember('usage', { spent: 3 });
    expect(memory.recall('usage')).toEqual({ spent: 3 });
    memory.remember('usage', null);
    expect(memory.recall('usage')).toBeNull();
  });

  it('never shows one person the data of another', () => {
    memory.remember('usage', { spent: 3 });
    user.set({ id: 'b' });
    expect(memory.recall('usage')).toBeNull();
  });

  it('drops everything when nobody is signed in', () => {
    memory.remember('usage', { spent: 3 });
    user.set(null);
    TestBed.tick();
    expect(memory.recall('usage')).toBeNull();
    memory.remember('usage', { spent: 4 }); // ignored while signed out
    user.set({ id: 'a' });
    expect(memory.recall('usage')).toBeNull();
  });
});
