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

/** A picture as a data: address. The page's security policy (src/server.ts, img-src 'self'
 * data:) blocks blob: pictures, so an object URL showed a broken photo. */
export function dataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error ?? new Error('The picture could not be read.'));
    reader.readAsDataURL(blob);
  });
}

/**
 * The signed in user's photo as a data: address for <img>. The photo needs the access token,
 * which lives in memory, so it is fetched with HttpClient instead of a plain image link.
 * It is fetched again whenever the user's `has_photo` changes.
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
    inject(DestroyRef).onDestroy(() => this.urlState.set(null));
  }

  /** After a new upload: has_photo stays true, so the effect alone would not fetch it. */
  refresh(): void {
    this.reload(!!this.auth.user()?.has_photo);
  }

  private reload(wanted: boolean): void {
    const version = ++this.version;
    if (!this.isBrowser || !wanted) {
      this.urlState.set(null);
      return;
    }
    this.api.photo().subscribe({
      next: (blob) => {
        dataUrl(blob).then(
          (url) => {
            if (version === this.version) this.urlState.set(url); // a newer request wins
          },
          () => {
            if (version === this.version) this.urlState.set(null);
          },
        );
      },
      error: () => {
        if (version === this.version) this.urlState.set(null);
      },
    });
  }
}
