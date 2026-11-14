import { Injectable, effect, inject } from '@angular/core';

import { AuthService } from '../auth/auth.service';

/**
 * The last data a page showed, so going back to it shows that at once while a fresh copy
 * loads, instead of an empty page that fills in a moment later (it flickered). Pages always
 * load again; this only covers the wait.
 *
 * Kept in memory only, per signed in person: keys include the user id, and everything is
 * dropped when nobody is signed in (log out, session expired).
 */
@Injectable({ providedIn: 'root' })
export class PageMemory {
  private readonly auth = inject(AuthService);
  private readonly memory = new Map<string, unknown>();

  constructor() {
    effect(() => {
      if (!this.auth.user()) this.memory.clear();
    });
  }

  recall<T>(key: string): T | null {
    const full = this.fullKey(key);
    return full ? ((this.memory.get(full) as T | undefined) ?? null) : null;
  }

  /** `null` forgets the key, for data that changed and should load fresh next time. */
  remember(key: string, value: unknown): void {
    const full = this.fullKey(key);
    if (!full) return;
    if (value === null) this.memory.delete(full);
    else this.memory.set(full, value);
  }

  private fullKey(key: string): string | null {
    const id = this.auth.user()?.id;
    return id ? `${id}:${key}` : null;
  }
}
