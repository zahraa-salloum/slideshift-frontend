import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  PLATFORM_ID,
  afterNextRender,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';

/**
 * A generated page in a sandboxed iframe, drawn at its real size (for example a 1280 by 720
 * slide) and scaled down to fit the space it has.
 *
 * The sandbox allows the page's own scripts (steps, tabs, flip cards) and nothing else:
 * without allow-same-origin the page gets an opaque origin, so it can not read the app's
 * storage or call the API, even though the server also sends a sandbox CSP.
 * Only URLs built by EditorApi.pageUrl reach this component.
 */
@Component({
  selector: 'ss-page-frame',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="box" [style.height.px]="boxHeight()">
      @if (safeSrc(); as url) {
        <iframe
          [src]="url"
          [title]="label()"
          sandbox="allow-scripts"
          allow="fullscreen; autoplay"
          allowfullscreen
          referrerpolicy="no-referrer"
          loading="lazy"
          [style.width.px]="useNativeViewport() ? available() : width()"
          [style.height.px]="useNativeViewport() ? boxHeight() : height()"
          [style.transform]="useNativeViewport() ? null : 'scale(' + scale() + ')'"
        ></iframe>
      }
    </div>
  `,
  styles: `
    :host {
      display: block;
    }
    .box {
      position: relative;
      width: 100%;
      overflow: hidden;
      border-radius: var(--radius-sm);
      background: var(--color-brand-white);
    }
    iframe {
      position: absolute;
      top: 0;
      left: 0;
      border: 0;
      transform-origin: 0 0;
      background: white;
    }
  `,
})
export class PageFrame {
  readonly src = input.required<string>();
  readonly label = input.required<string>();
  /** The page's own width in CSS pixels. */
  readonly width = input(1280);
  readonly height = input(720);
  /** Never scale up, only down. */
  readonly maxScale = input(1);
  /** Responsive players can fit themselves without a second transform on desktop. */
  readonly nativeViewport = input(false);

  private readonly sanitizer = inject(DomSanitizer);
  protected readonly available = signal(0);
  protected readonly useNativeViewport = computed(
    () => this.nativeViewport() && this.available() > 700,
  );

  protected readonly safeSrc = computed<SafeResourceUrl | null>(() => {
    const src = this.src();
    // Same origin API pages only. Anything else is refused rather than trusted.
    if (!src.startsWith('/api/')) return null;
    return this.sanitizer.bypassSecurityTrustResourceUrl(src);
  });
  protected readonly scale = computed(() => {
    const space = this.available();
    return space ? Math.min(this.maxScale(), space / this.width()) : 1;
  });
  protected readonly boxHeight = computed(() => {
    const scale = this.useNativeViewport() ? this.available() / this.width() : this.scale();
    return Math.round(this.height() * scale);
  });

  constructor() {
    if (!isPlatformBrowser(inject(PLATFORM_ID))) return;
    const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    // Measure once after the first render, then follow size changes.
    afterNextRender(() => this.available.set(host.clientWidth));
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(([entry]) => this.available.set(entry.contentRect.width));
    observer.observe(host);
    inject(DestroyRef).onDestroy(() => observer.disconnect());
  }
}
