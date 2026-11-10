import { ChangeDetectionStrategy, Component, forwardRef, input, signal } from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';

let nextId = 0;

/** Figma "Checkbox". A native checkbox, so keyboard and screen reader support is built in. */
@Component({
  selector: 'ss-checkbox',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => Checkbox), multi: true }],
  template: `
    <input
      type="checkbox"
      [id]="inputId"
      [checked]="checked()"
      [disabled]="disabled()"
      [attr.aria-invalid]="invalid() ? 'true' : null"
      (change)="onToggle($event)"
      (blur)="onTouched()"
    />
    <label [for]="inputId"><ng-content /></label>
  `,
  styles: `
    :host {
      display: flex;
      align-items: center;
      gap: var(--space-3);
      font: 600 14px/1.5 var(--font-sans);
    }
    input {
      appearance: none;
      display: grid;
      place-items: center;
      width: 20px;
      height: 20px;
      margin: 0;
      border: 1.5px solid var(--color-text-secondary);
      border-radius: var(--radius-sm);
      background: var(--color-surface);
      cursor: pointer;
      flex-shrink: 0;
    }
    input[aria-invalid='true'] {
      border-color: var(--color-error);
    }
    input:checked {
      border-color: var(--color-brand-primary);
      background: var(--color-brand-primary);
    }
    input:checked::after {
      content: '';
      width: 5px;
      height: 10px;
      margin-top: -2px;
      border: solid var(--color-brand-white);
      border-width: 0 2px 2px 0;
      transform: rotate(45deg);
    }
    label {
      cursor: pointer;
    }
  `,
})
export class Checkbox implements ControlValueAccessor {
  readonly invalid = input(false);

  protected readonly inputId = `ss-checkbox-${nextId++}`;
  protected readonly checked = signal(false);
  protected readonly disabled = signal(false);

  private onChange: (value: boolean) => void = () => undefined;
  protected onTouched: () => void = () => undefined;

  protected onToggle(event: Event): void {
    const value = (event.target as HTMLInputElement).checked;
    this.checked.set(value);
    this.onChange(value);
  }

  writeValue(value: boolean | null): void {
    this.checked.set(!!value);
  }

  registerOnChange(fn: (value: boolean) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(isDisabled: boolean): void {
    this.disabled.set(isDisabled);
  }
}
