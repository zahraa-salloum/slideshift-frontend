import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  effect,
  inject,
  input,
  output,
} from '@angular/core';

import { Icon } from '../icon/icon';

/**
 * Put under a long list: when it comes near the bottom of the window it asks for more, and once
 * those are in, it asks again while it is still in view, so a tall window fills up. Used by My
 * projects, a course page and the template pages instead of a Show more button (rows 219, 220).
 */
@Component({
  selector: 'ss-load-more',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Icon],
  template: `
    <div class="more" role="status">
      @if (loading()) {
        <ss-icon name="loader" [size]="16" class="spin" /> {{ label() }}
      }
    </div>
  `,
  styles: `
    .more {
      display: flex;
      justify-content: center;
      align-items: center;
      gap: var(--space-2);
      min-height: 32px;
      margin-top: var(--space-6);
      font: 400 12px/1.4 var(--font-sans);
      color: var(--color-text-secondary);
    }
    .spin {
      animation: spin 1.2s linear infinite;
    }
    @keyframes spin {
      to {
        transform: rotate(360deg);
      }
    }
  `,
})
export class LoadMore {
  /** More is on its way: nothing more is asked for until it comes. */
  readonly loading = input(false);
  readonly label = input('Loading more…');
  readonly more = output<void>();

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private observer: IntersectionObserver | null = null;

  constructor() {
    afterNextRender(() => {
      if (typeof IntersectionObserver === 'undefined') return;
      this.observer = new IntersectionObserver(
        (entries) => {
          if (entries.some((e) => e.isIntersecting) && !this.loading()) this.more.emit();
        },
        { rootMargin: '0px 0px 400px 0px' },
      );
      this.observer.observe(this.host.nativeElement);
    });
    // A page came in and the marker is still in view: the observer reports nothing new, so ask again.
    effect(() => {
      if (this.loading() || !this.observer) return;
      const observer = this.observer;
      setTimeout(() => {
        observer.unobserve(this.host.nativeElement);
        observer.observe(this.host.nativeElement);
      }, 50);
    });
    inject(DestroyRef).onDestroy(() => this.observer?.disconnect());
  }
}
