import { isPlatformBrowser } from '@angular/common';
import {
  DestroyRef,
  Injectable,
  PLATFORM_ID,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';

import { AuthService } from '../auth/auth.service';
import { AccountApi } from './account.api';

/**
 * The signed in user's photo as an object URL for <img>. The photo needs the access token,
 * which lives in memory, so it is fetched with HttpClient instead of a plain image link.
 * It is fetched again whenever the user's `has_photo` changes, and the old URL is released.
 */
@Injectable({ providedIn: 'root' })
export class ProfilePhoto {
  private readonly api = inject(AccountApi);
  private readonly auth = inject(AuthService);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly urlState = signal<string | null>(null);
  private version = 0;

  readonly url = this.urlState.asReadonly();

  constructor() {
    effect(() => {
      const user = this.auth.user();
      const wanted = !!user?.has_photo;
      untracked(() => this.reload(wanted));
    });
    inject(DestroyRef).onDestroy(() => this.release());
  }

  /** After a new upload: has_photo stays true, so the effect alone would not fetch it. */
  refresh(): void {
    this.reload(!!this.auth.user()?.has_photo);
  }

  private reload(wanted: boolean): void {
    const version = ++this.version;
    if (!this.isBrowser || !wanted) {
      this.release();
      return;
    }
    this.api.photo().subscribe({
      next: (blob) => {
        if (version !== this.version) return; // a newer request won
        this.release();
        this.urlState.set(URL.createObjectURL(blob));
      },
      error: () => {
        if (version === this.version) this.release();
      },
    });
  }

  private release(): void {
    const old = this.urlState();
    if (old) URL.revokeObjectURL(old);
    this.urlState.set(null);
  }
}
