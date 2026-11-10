import { ChangeDetectionStrategy, Component, input } from '@angular/core';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
export type ButtonSize = 'md' | 'sm';

/**
 * Figma "Button": Primary, Secondary, Ghost, Danger in Medium (40) and Small (32).
 * Applied to a native <button> or <a>, so keyboard and screen reader behaviour stay native.
 * One primary button per screen.
 *
 *   <button ssButton variant="primary"><ss-icon name="plus" /> New project</button>
 */
@Component({
  selector: 'button[ssButton], a[ssButton]',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: '<ng-content />',
  host: {
    class: 'ss-button',
    '[class.ss-button--primary]': "variant() === 'primary'",
    '[class.ss-button--secondary]': "variant() === 'secondary'",
    '[class.ss-button--ghost]': "variant() === 'ghost'",
    '[class.ss-button--danger]': "variant() === 'danger'",
    '[class.ss-button--sm]': "size() === 'sm'",
    '[class.ss-button--block]': 'block()',
  },
  styles: `
    :host {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: var(--space-2);
      height: 40px;
      padding: 0 var(--space-4);
      border: 1px solid transparent;
      border-radius: var(--radius-md);
      font: 600 14px/1 var(--font-sans);
      white-space: nowrap;
      cursor: pointer;
      text-decoration: none;
      transition:
        background-color var(--motion-fast),
        border-color var(--motion-fast),
        color var(--motion-fast);
    }
    :host(.ss-button--sm) {
      height: 32px;
      padding: 0 var(--space-3);
      font-size: 12px;
    }
    :host(.ss-button--block) {
      width: 100%;
    }
    :host(:hover) {
      text-decoration: none;
    }
    :host(.ss-button--primary) {
      background: var(--color-brand-primary);
      color: var(--color-brand-white);
    }
    :host(.ss-button--primary:hover) {
      background: var(--color-primary-hover);
    }
    :host(.ss-button--secondary) {
      background: var(--color-surface);
      border-color: var(--color-brand-primary);
      color: var(--color-brand-primary);
    }
    :host(.ss-button--secondary:hover),
    :host(.ss-button--ghost:hover) {
      background: var(--color-info-tint);
    }
    :host(.ss-button--ghost) {
      background: transparent;
      color: var(--color-brand-primary);
    }
    :host(.ss-button--danger) {
      background: var(--color-error);
      color: var(--color-brand-white);
    }
    :host(.ss-button--danger:hover) {
      background: var(--color-danger-hover);
    }
    :host(:disabled),
    :host([aria-disabled='true']) {
      cursor: not-allowed;
      opacity: 0.4;
      pointer-events: none;
    }
  `,
})
export class Button {
  readonly variant = input<ButtonVariant>('secondary');
  readonly size = input<ButtonSize>('md');
  readonly block = input(false);
}
