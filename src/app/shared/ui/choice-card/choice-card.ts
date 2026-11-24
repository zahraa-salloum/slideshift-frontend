import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

let nextId = 0;

/**
 * Figma "Radio row" and "Option card": a native radio button with a title and a line of
 * explanation. Native radios keep arrow key navigation within the group and screen reader
 * announcements ("2 of 3, selected") for free.
 */
@Component({
  selector: 'ss-choice-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <label class="card" [class.card--on]="checked()" [class.card--disabled]="disabled()">
      <input
        type="radio"
        [name]="name()"
        [value]="value()"
        [checked]="checked()"
        [disabled]="disabled()"
        [attr.aria-describedby]="description() ? descId : null"
        (change)="picked.emit(value())"
      />
      <span class="text">
        <span class="title">{{ title() }}</span>
        @if (description()) {
          <span class="description" [id]="descId">{{ description() }}</span>
        }
        <ng-content />
      </span>
    </label>
  `,
  styles: `
    /* Cards side by side are as tall as the tallest: "Leave them out" was shorter than the card
       beside it, whose text took two lines (row 327). */
    :host {
      display: block;
    }
    .card {
      box-sizing: border-box;
      height: 100%;
      display: flex;
      gap: var(--space-3);
      align-items: flex-start;
      padding: var(--space-4);
      border: 1px solid var(--color-border);
      border-radius: var(--radius-lg);
      background: var(--color-surface);
      cursor: pointer;
      transition:
        border-color var(--motion-fast),
        background-color var(--motion-fast);
    }
    .card:hover {
      border-color: var(--color-brand-secondary);
    }
    .card--on,
    .card--on:hover {
      border: 2px solid var(--color-brand-primary);
      padding: calc(var(--space-4) - 1px);
      background: var(--color-info-tint);
    }
    .card--disabled {
      opacity: 0.55;
      cursor: not-allowed;
    }
    .card:has(:focus-visible) {
      outline: 2px solid var(--color-focus-ring);
      outline-offset: 2px;
    }
    input {
      width: 20px;
      height: 20px;
      margin: 0;
      accent-color: var(--color-brand-primary);
      flex-shrink: 0;
    }
    input:focus-visible {
      outline: none;
    }
    .text {
      display: grid;
      gap: var(--space-1);
      min-width: 0;
      flex: 1;
    }
    .title {
      font: 600 14px/1.4 var(--font-sans);
    }
    .description {
      font: 400 12px/1.4 var(--font-sans);
      color: var(--color-text-secondary);
    }
  `,
})
export class ChoiceCard {
  readonly name = input.required<string>();
  readonly value = input.required<string>();
  readonly title = input.required<string>();
  readonly description = input('');
  readonly checked = input(false);
  readonly disabled = input(false);
  readonly picked = output<string>();

  protected readonly descId = `ss-choice-${nextId++}`;
}
