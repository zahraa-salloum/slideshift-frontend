import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

/** Figma "Avatar": initials in a brand circle, 32 or 40 px. */
@Component({
  selector: 'ss-avatar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<span aria-hidden="true">{{ initials() }}</span>`,
  host: { '[style.--avatar-size.px]': 'size()' },
  styles: `
    :host {
      display: inline-grid;
      place-items: center;
      width: var(--avatar-size);
      height: var(--avatar-size);
      border-radius: 50%;
      background: var(--color-brand-primary);
      color: var(--color-brand-white);
      font: 600 12px/1 var(--font-sans);
      flex-shrink: 0;
      user-select: none;
    }
  `,
})
export class Avatar {
  readonly name = input.required<string>();
  readonly size = input<32 | 40>(32);

  protected readonly initials = computed(() => initialsOf(this.name()));
}

export function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  const first = parts[0][0] ?? '';
  const last = parts.length > 1 ? (parts[parts.length - 1][0] ?? '') : '';
  return (first + last).toUpperCase();
}
