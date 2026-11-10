import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

/** Figma "Avatar": the profile photo, or initials in a brand circle when there is none. */
@Component({
  selector: 'ss-avatar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (src(); as url) {
      <img [src]="url" alt="" [width]="size()" [height]="size()" />
    } @else {
      <span aria-hidden="true">{{ initials() }}</span>
    }
  `,
  host: {
    '[style.--avatar-size.px]': 'size()',
    '[style.font-size.px]': 'size() > 40 ? 20 : 12',
  },
  styles: `
    :host {
      display: inline-grid;
      place-items: center;
      width: var(--avatar-size);
      height: var(--avatar-size);
      border-radius: 50%;
      background: var(--color-brand-primary);
      color: var(--color-brand-white);
      font-family: var(--font-sans);
      font-weight: 600;
      line-height: 1;
      flex-shrink: 0;
      overflow: hidden;
      user-select: none;
    }
    img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
  `,
})
export class Avatar {
  readonly name = input.required<string>();
  readonly size = input<32 | 40 | 64>(32);
  /** An object URL of the photo (see ProfilePhoto). Initials are shown without one. */
  readonly src = input<string | null>(null);

  protected readonly initials = computed(() => initialsOf(this.name()));
}

export function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  const first = parts[0][0] ?? '';
  const last = parts.length > 1 ? (parts[parts.length - 1][0] ?? '') : '';
  return (first + last).toUpperCase();
}
