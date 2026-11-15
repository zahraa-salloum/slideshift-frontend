import {
  ChangeDetectionStrategy,
  Component,
  computed,
  forwardRef,
  input,
  signal,
} from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';

import { Icon } from '../icon/icon';

let nextId = 0;

/**
 * Figma "Input": label, value, hint, error, optional show password toggle.
 * Works with reactive forms. The hint and error are linked to the input with
 * aria-describedby, and the error is announced when it appears.
 */
@Component({
  selector: 'ss-text-field',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Icon],
  providers: [
    { provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => TextField), multi: true },
  ],
  template: `
    <label class="label" [for]="inputId">{{ label() }}</label>
    <div class="control" [class.control--error]="!!error()" [class.control--disabled]="disabled()">
      <input
        [id]="inputId"
        [type]="effectiveType()"
        [value]="value()"
        [attr.name]="name()"
        [attr.autocomplete]="autocomplete()"
        [attr.placeholder]="placeholder() || null"
        [attr.inputmode]="inputmode()"
        [attr.maxlength]="maxlength()"
        [attr.aria-invalid]="error() ? 'true' : null"
        [attr.aria-describedby]="describedBy()"
        [attr.aria-required]="required() ? 'true' : null"
        [disabled]="disabled()"
        spellcheck="false"
        (input)="onInput($event)"
      />
      @if (type() === 'password') {
        <button
          type="button"
          class="toggle"
          [attr.aria-label]="revealed() ? 'Hide password' : 'Show password'"
          [attr.aria-pressed]="revealed()"
          (click)="revealed.set(!revealed())"
        >
          <ss-icon name="eye" [size]="20" />
        </button>
      }
    </div>
    @if (error()) {
      <p class="message message--error" [id]="errorId" role="alert">{{ error() }}</p>
    } @else if (hint()) {
      <p class="message" [id]="hintId">{{ hint() }}</p>
    }
  `,
  styles: `
    :host {
      display: block;
    }
    .label {
      display: block;
      margin-bottom: var(--space-2);
      font: 600 14px/1.5 var(--font-sans);
    }
    .control {
      display: flex;
      align-items: center;
      height: 40px;
      border: 1px solid var(--color-border);
      border-radius: var(--radius-md);
      background: var(--color-surface);
      transition: border-color var(--motion-fast);
      /* Clips what the browser paints inside the field (Chrome's square autofill box, which
         left a thin blue line along the rounded top after the field lost focus). */
      overflow: hidden;
    }
    .control:focus-within {
      border-color: var(--color-brand-primary);
      box-shadow: 0 0 0 1px var(--color-brand-primary);
    }
    .control--error,
    .control--error:focus-within {
      border-color: var(--color-error);
      box-shadow: 0 0 0 1px var(--color-error);
    }
    .control--disabled {
      background: var(--color-hover);
    }
    input {
      flex: 1;
      min-width: 0;
      height: 100%;
      padding: 0 var(--space-3);
      border: 0;
      border-radius: 0;
      background: transparent;
      outline: none;
    }
    input::placeholder {
      color: var(--color-text-secondary);
    }
    input:disabled {
      color: var(--color-disabled-text);
      cursor: not-allowed;
    }
    .toggle {
      display: grid;
      place-items: center;
      width: 40px;
      height: 100%;
      border: 0;
      background: transparent;
      color: var(--color-text-secondary);
      cursor: pointer;
      border-radius: 0 var(--radius-md) var(--radius-md) 0;
    }
    /* Inside the clipped field, the keyboard focus ring is drawn inward so it stays visible. */
    .toggle:focus-visible {
      outline-offset: -3px;
    }
    .toggle[aria-pressed='true'] {
      color: var(--color-brand-primary);
    }
    .message {
      margin-top: var(--space-1);
      font: 400 12px/1.4 var(--font-sans);
      color: var(--color-text-secondary);
    }
    .message--error {
      color: var(--color-error);
    }
  `,
})
export class TextField implements ControlValueAccessor {
  readonly label = input.required<string>();
  readonly type = input<'text' | 'email' | 'password' | 'search'>('text');
  readonly name = input<string>();
  readonly autocomplete = input<string>();
  readonly placeholder = input<string>();
  readonly inputmode = input<string>();
  readonly maxlength = input<number>();
  readonly hint = input<string>();
  readonly error = input<string | null>();
  readonly required = input(false);

  protected readonly inputId = `ss-field-${nextId++}`;
  protected readonly hintId = `${this.inputId}-hint`;
  protected readonly errorId = `${this.inputId}-error`;
  protected readonly value = signal('');
  protected readonly disabled = signal(false);
  protected readonly revealed = signal(false);

  protected readonly effectiveType = computed(() =>
    this.type() === 'password' && this.revealed() ? 'text' : this.type(),
  );
  protected readonly describedBy = computed(() =>
    this.error() ? this.errorId : this.hint() ? this.hintId : null,
  );

  private onChange: (value: string) => void = () => undefined;
  /** Not called on blur: a field is marked touched only when its form is sent (see errorFor). */
  protected onTouched: () => void = () => undefined;

  protected onInput(event: Event): void {
    const next = (event.target as HTMLInputElement).value;
    this.value.set(next);
    this.onChange(next);
  }

  writeValue(value: string | null): void {
    this.value.set(value ?? '');
  }

  registerOnChange(fn: (value: string) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(isDisabled: boolean): void {
    this.disabled.set(isDisabled);
  }
}
