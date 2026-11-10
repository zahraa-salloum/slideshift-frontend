import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/**
 * The SlideShift logo, inline so it follows the theme: the white gap uses
 * --color-brand-white and "Slide" uses --color-brand-black.
 */
@Component({
  selector: 'ss-logo',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './logo.html',
  styles: `
    :host {
      display: inline-block;
      line-height: 0;
    }
    .logo {
      height: var(--logo-height, 44px);
      width: auto;
      overflow: visible;
    }
    .logo__shadow {
      fill: var(--logo-shadow);
    }
    .logo__back {
      fill: var(--logo-back);
    }
    .logo__front {
      fill: var(--logo-front);
      stroke: var(--color-brand-white);
      stroke-width: 2;
      stroke-linejoin: round;
    }
    .logo__highlight {
      fill: var(--color-brand-white);
      fill-opacity: 0.08;
    }
    .logo__slide,
    .logo__shift {
      stroke: var(--color-brand-white);
      stroke-width: 8;
      stroke-linejoin: round;
      paint-order: stroke;
    }
    .logo__slide {
      fill: var(--color-brand-black);
    }
    .logo__shift {
      fill: var(--color-brand-primary);
    }
  `,
})
export class Logo {
  readonly label = input('SlideShift');
  /** Set when a visible text label already names the product next to the logo. */
  readonly decorative = input(false);
}
