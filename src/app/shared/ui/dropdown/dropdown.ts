import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  forwardRef,
  inject,
  input,
  output,
  signal,
  viewChild,
  viewChildren,
} from '@angular/core';
import { CdkListbox, CdkOption, ListboxValueChangeEvent } from '@angular/cdk/listbox';
import { CdkConnectedOverlay, CdkOverlayOrigin, ConnectedPosition } from '@angular/cdk/overlay';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';

import { Icon } from '../icon/icon';
import { IconName } from '../icon/icons';

export interface DropdownOption {
  value: string;
  label: string;
  /** A second, quieter line (a price, a course name). */
  hint?: string;
}

let nextId = 0;

const POSITIONS: ConnectedPosition[] = [
  { originX: 'start', originY: 'bottom', overlayX: 'start', overlayY: 'top', offsetY: 4 },
  { originX: 'start', originY: 'top', overlayX: 'start', overlayY: 'bottom', offsetY: -4 },
  { originX: 'end', originY: 'bottom', overlayX: 'end', overlayY: 'top', offsetY: 4 },
];

/**
 * Figma "Dropdown": a button that shows the choice, and a list drawn like the course menu in
 * the top bar, the chosen item named in brand colour. The list is a CDK listbox, so it has the
 * listbox and option roles, arrow keys, Home and End, typing a letter to jump, Enter or Space
 * to choose and Escape to close, and focus goes back to the button afterwards.
 *
 * Use it with `[value]` and `(valueChange)`, or with a form control (`formControlName`).
 */
@Component({
  selector: 'ss-dropdown',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CdkConnectedOverlay, CdkOverlayOrigin, CdkListbox, CdkOption, Icon],
  providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => Dropdown), multi: true }],
  template: `
    <button
      #trigger
      #origin="cdkOverlayOrigin"
      cdkOverlayOrigin
      type="button"
      class="trigger"
      [class.trigger--sm]="size() === 'sm'"
      [class.trigger--open]="open()"
      [class.trigger--icon]="!!icon()"
      [disabled]="isDisabled()"
      aria-haspopup="listbox"
      [attr.aria-expanded]="open()"
      [attr.aria-controls]="open() ? listId : null"
      [attr.aria-label]="label() + ': ' + selectedLabel()"
      [attr.id]="buttonId() || null"
      (click)="toggle()"
      (keydown)="onTriggerKey($event)"
    >
      @if (icon(); as name) {
        <ss-icon class="lead" [name]="name" [size]="20" />
      }
      <span class="text">{{ selectedLabel() }}</span>
      <ss-icon class="chevron" name="chevron-down" [size]="16" />
    </button>

    <ng-template
      cdkConnectedOverlay
      [cdkConnectedOverlayOrigin]="origin"
      [cdkConnectedOverlayOpen]="open()"
      [cdkConnectedOverlayPositions]="positions"
      [cdkConnectedOverlayMinWidth]="minWidth()"
      (overlayOutsideClick)="close(false)"
      (detach)="close(false)"
    >
      <ul
        cdkListbox
        class="menu ss-dropdown-list"
        [id]="listId"
        [attr.aria-label]="label()"
        [cdkListboxValue]="listValue()"
        (cdkListboxValueChange)="pick($event)"
      >
        @for (option of options(); track option.value) {
          <li
            class="menu__item menu__item--compact ss-dropdown-option"
            [cdkOption]="option.value"
            [class.ss-dropdown-option--on]="option.value === current()"
            tabindex="-1"
            (click)="pickedAgain(option.value)"
            (keydown)="onListKey($event)"
          >
            <span class="ss-dropdown-text">
              <span class="menu__label">{{ option.label }}</span>
              @if (option.hint) {
                <span class="menu__meta">{{ option.hint }}</span>
              }
            </span>
          </li>
        }
      </ul>
    </ng-template>
  `,
  styleUrl: './dropdown.css',
})
export class Dropdown implements ControlValueAccessor {
  private readonly injector = inject(Injector);

  readonly options = input.required<DropdownOption[]>();
  /** Accessible name, read before the choice: "Mode: All modes". */
  readonly label = input.required<string>();
  readonly value = input<string | null>(null);
  readonly size = input<'md' | 'sm'>('md');
  readonly icon = input<IconName | null>(null);
  readonly disabled = input(false);
  /** For a visible <label for="..."> outside the component. */
  readonly buttonId = input<string>('');
  readonly valueChange = output<string>();

  private readonly trigger = viewChild.required<ElementRef<HTMLButtonElement>>('trigger');
  private readonly listbox = viewChild(CdkListbox);
  private readonly optionItems = viewChildren(CdkOption);

  protected readonly listId = `ss-dropdown-${nextId++}`;
  protected readonly positions = POSITIONS;
  protected readonly open = signal(false);
  protected readonly minWidth = signal(0);
  private readonly written = signal<string | null>(null);
  private readonly formDisabled = signal(false);
  private usesForm = false;
  private onChange: (value: string) => void = () => undefined;
  private onTouched: () => void = () => undefined;

  /** The form value when used with a form control, else the bound value. */
  protected readonly current = computed(() => (this.usesForm ? this.written() : this.value()));
  /**
   * The listbox's value: the current one only when it is among the options. A value with no
   * option (a course deleted since it was picked, kept in the wizard's draft) made the CDK listbox
   * throw, and the list then opened in the top left corner of the page.
   */
  protected readonly listValue = computed(() => {
    const value = this.current();
    return this.options().some((o) => o.value === value) ? [value] : [];
  });
  protected readonly isDisabled = computed(() => this.disabled() || this.formDisabled());
  protected readonly selectedLabel = computed(
    () => this.options().find((o) => o.value === this.current())?.label ?? '',
  );

  protected toggle(): void {
    if (this.open()) this.close(true);
    else this.show();
  }

  protected onTriggerKey(event: KeyboardEvent): void {
    if (['ArrowDown', 'ArrowUp'].includes(event.key) && !this.open()) {
      event.preventDefault();
      this.show();
    }
  }

  protected onListKey(event: KeyboardEvent): void {
    if (event.key === 'Enter' || event.key === ' ') {
      // The listbox says nothing when the chosen item is chosen again; close the list then.
      const item = (event.target as HTMLElement | null)?.closest('[role="option"]');
      const index = item?.parentElement ? [...item.parentElement.children].indexOf(item) : -1;
      const value = this.options()[index]?.value;
      if (value !== undefined) this.pickedAgain(value);
    } else if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation(); // a dialog around it stays open
      this.close(true);
    } else if (event.key === 'Tab') {
      this.close(false);
    }
  }

  /** A click or Enter on the item that is already chosen: nothing to change, close. */
  protected pickedAgain(value: string): void {
    if (value === this.current()) this.close(true);
  }

  /**
   * Choosing the item that is already chosen makes the listbox report an empty value (it
   * un-chooses it). A dropdown always has a choice, so that just closes the list.
   */
  protected pick(event: ListboxValueChangeEvent<string | null>): void {
    const value = event.value[0];
    if (typeof value === 'string' && value !== this.current()) {
      if (this.usesForm) {
        this.written.set(value);
        this.onChange(value);
      }
      this.valueChange.emit(value);
    }
    this.close(true);
  }

  private show(): void {
    if (this.isDisabled()) return;
    this.minWidth.set(this.trigger().nativeElement.offsetWidth);
    this.open.set(true);
    // The list exists after this render; move focus into it, on the chosen option.
    afterNextRender(
      () => {
        const list = this.listbox();
        if (!list) return;
        list.focus();
        const chosen = this.optionItems().find((o) => o.value === this.current());
        if (chosen) chosen.focus();
      },
      { injector: this.injector },
    );
  }

  close(refocus: boolean): void {
    if (!this.open()) return;
    this.open.set(false);
    this.onTouched();
    if (refocus) this.trigger().nativeElement.focus();
  }

  // ControlValueAccessor
  writeValue(value: unknown): void {
    this.usesForm = true;
    this.written.set(value === null || value === undefined ? null : String(value));
  }

  registerOnChange(fn: (value: string) => void): void {
    this.usesForm = true;
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(disabled: boolean): void {
    this.formDisabled.set(disabled);
  }
}
