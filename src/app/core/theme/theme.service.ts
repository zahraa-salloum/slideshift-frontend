import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import { Injectable, PLATFORM_ID, computed, effect, inject, signal } from '@angular/core';

import { ThemePreference } from '../models/user.model';

const STORAGE_KEY = 'ss_theme';

/**
 * Light, Dark or Match my system. Sets `data-theme` on <html> (left out for "system"),
 * which switches every token in tokens.css. A small inline script in index.html applies
 * the stored choice before the first paint, so there is no flash of the wrong theme.
 */
@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly document = inject(DOCUMENT);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly systemDark = signal(this.queryDark());

  readonly preference = signal<ThemePreference>(this.readStored());
  readonly effective = computed<'light' | 'dark'>(() => {
    const pref = this.preference();
    if (pref === 'system') return this.systemDark() ? 'dark' : 'light';
    return pref;
  });

  constructor() {
    if (this.isBrowser) {
      window
        .matchMedia('(prefers-color-scheme: dark)')
        .addEventListener('change', (e) => this.systemDark.set(e.matches));
    }
    effect(() => this.apply(this.preference()));
  }

  set(preference: ThemePreference): void {
    this.preference.set(preference);
  }

  /** The top bar button: flips between explicit light and dark. */
  toggle(): ThemePreference {
    const next = this.effective() === 'dark' ? 'light' : 'dark';
    this.preference.set(next);
    return next;
  }

  private apply(preference: ThemePreference): void {
    const root = this.document.documentElement;
    if (preference === 'system') root.removeAttribute('data-theme');
    else root.setAttribute('data-theme', preference);
    if (!this.isBrowser) return;
    try {
      localStorage.setItem(STORAGE_KEY, preference);
    } catch {
      /* storage blocked: the choice still applies for this visit */
    }
  }

  private readStored(): ThemePreference {
    if (!this.isBrowser) return 'system';
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      return stored === 'light' || stored === 'dark' ? stored : 'system';
    } catch {
      return 'system';
    }
  }

  private queryDark(): boolean {
    return this.isBrowser && window.matchMedia('(prefers-color-scheme: dark)').matches;
  }
}
