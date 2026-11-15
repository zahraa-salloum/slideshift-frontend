import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  input,
  signal,
  inject,
  DestroyRef,
  PLATFORM_ID,
} from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { DomSanitizer } from '@angular/platform-browser';

/**
 * An example page made by the pipeline (a template slide or a lecture), drawn at its own width and
 * scaled to fit the box, as a thumbnail or a preview. The page runs sandboxed: scripts only, no
 * access to the app (no same origin), so a lecture's buttons work and nothing else can.
 */
@Component({
  selector: 'ss-example-frame',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <!-- Two frames, as a srcdoc attribute (even empty) wins over src. -->
    @if (src()) {
      <iframe
        [src]="address()"
        [title]="label()"
        sandbox="allow-scripts"
        [attr.tabindex]="interactive() ? null : -1"
        [attr.scrolling]="interactive() ? null : 'no'"
        [style.width.px]="width()"
        [style.height.px]="height()"
        [style.transform]="'scale(' + scale() + ')'"
        [class.static]="!interactive()"
      ></iframe>
    } @else {
      <iframe
        [srcdoc]="page()"
        [title]="label()"
        sandbox="allow-scripts"
        [attr.tabindex]="interactive() ? null : -1"
        [attr.scrolling]="interactive() ? null : 'no'"
        [style.width.px]="width()"
        [style.height.px]="height()"
        [style.transform]="'scale(' + scale() + ')'"
        [class.static]="!interactive()"
      ></iframe>
    }
  `,
  styles: `
    :host {
      display: block;
      position: relative;
      overflow: hidden;
      aspect-ratio: var(--ratio);
      background: var(--color-surface);
    }
    iframe {
      position: absolute;
      top: 0;
      left: 0;
      border: 0;
      transform-origin: 0 0;
    }
    .static {
      pointer-events: none;
    }
  `,
  host: { '[style.--ratio]': 'width() + " / " + height()' },
})
export class ExampleFrame {
  /** The page, a whole HTML document. */
  readonly html = input('');
  /**
   * Or its address on the API, for a page that runs its own script (a lecture moving screen by
   * screen): a page written into the frame runs under the app's policy, which allows no inline
   * script. The API serves it sandboxed with its own policy.
   */
  readonly src = input<string | null>(null);
  readonly label = input('Example');
  /** The page's own size: 1280 by 720 for a slide. */
  readonly width = input(1280);
  readonly height = input(720);
  /** A preview can be clicked and scrolled; a thumbnail can not. */
  readonly interactive = input(false);

  /**
   * The page as a trusted document. Angular would strip its <style> and <script> otherwise, and
   * the page would show unstyled. It is safe here: the HTML comes from SlideShift's own renderer
   * (fixed example content, colours checked as hex), and the frame has no same origin, so even a
   * script in it can not reach the app, its storage or its session.
   */
  private readonly sanitizer = inject(DomSanitizer);
  protected readonly page = computed(() => this.sanitizer.bypassSecurityTrustHtml(this.html()));
  protected readonly address = computed(() => {
    const src = this.src();
    // Only an address on the API itself (same origin), never one from content.
    return this.sanitizer.bypassSecurityTrustResourceUrl(
      src?.startsWith('/') ? src : 'about:blank',
    );
  });

  private readonly boxWidth = signal(0);
  protected readonly scale = computed(() => (this.boxWidth() || this.width()) / this.width());

  constructor() {
    const host = inject(ElementRef<HTMLElement>).nativeElement as HTMLElement;
    // Watched from the start, in the browser only: afterNextRender missed the frame when it was
    // made inside a block that appeared later, and the page stayed at full size (scale 1).
    if (!isPlatformBrowser(inject(PLATFORM_ID)) || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(([entry]) => this.boxWidth.set(entry.contentRect.width));
    observer.observe(host);
    inject(DestroyRef).onDestroy(() => observer.disconnect());
  }
}
