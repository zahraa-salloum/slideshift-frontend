import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

import { TextField, TextFit } from '../../core/models/editor.model';
import { Icon } from '../../shared/ui/icon/icon';

/** The page's own name: its title (or a screen's heading) and subtitle. */
export function isHead(path: string): boolean {
  return path === 'title' || path === 'heading' || path === 'subtitle';
}

/** The draft key of the lecturer's new paragraph (Add text). */
export const ADD_TEXT = 'add';

/** Whether the lecturer may remove a text: not the title and not a quiz question (row 286). */
export function removable(path: string): boolean {
  return path !== 'title' && path !== 'heading' && !path.endsWith('question');
}

/**
 * Figma "Edit text": the right hand panel while the lecturer changes the words of one slide or
 * screen. One field per text, in reading order. Only the words change; the layout, colours and font
 * stay. The draft lives in the editor page, so Cancel throws it away.
 */
@Component({
  selector: 'ss-edit-text',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Icon],
  template: `
    <aside class="panel" aria-labelledby="edit-text-title">
      <div class="head">
        <h2 id="edit-text-title">Edit text</h2>
        <p>{{ where() }}. Change any text here.</p>
      </div>
      <div class="fields">
        @for (field of fields(); track field.path) {
          <div class="field">
            <div class="field__head">
              <label [for]="'text-' + field.path">{{ field.label }}</label>
              @if (removed(field)) {
                <button type="button" class="link" (click)="keep(field)">Keep it</button>
              } @else if (canRemove(field)) {
                <button
                  type="button"
                  class="link link--remove"
                  [attr.aria-label]="'Remove ' + field.label"
                  (click)="remove(field)"
                >
                  <ss-icon name="trash" [size]="16" />
                  Remove
                </button>
              }
            </div>
            @if (removed(field)) {
              <p class="removed">Removed: "{{ field.value }}". The items after it move up.</p>
            } @else {
              <textarea
                [id]="'text-' + field.path"
                rows="1"
                maxlength="600"
                [class.changed]="changed(field)"
                [value]="valueOf(field)"
                [attr.aria-describedby]="hint(field) ? 'hint-' + field.path : null"
                (input)="edited.emit({ path: field.path, value: $any($event.target).value })"
              ></textarea>
              @if (hint(field); as text) {
                <p class="hint" [id]="'hint-' + field.path">{{ text }}</p>
              }
            }
          </div>
        } @empty {
          <p class="hint">This {{ noun() }} has no text to change.</p>
        }
        @if (adding()) {
          <div class="field">
            <div class="field__head">
              <label for="text-add">New text</label>
              <button type="button" class="link" (click)="cancelAdd()">Cancel</button>
            </div>
            <textarea
              id="text-add"
              rows="2"
              maxlength="600"
              class="changed"
              [value]="draft()[addKey] ?? ''"
              aria-describedby="hint-add"
              (input)="edited.emit({ path: addKey, value: $any($event.target).value })"
            ></textarea>
            <p class="hint" id="hint-add">Added as a paragraph.</p>
          </div>
        } @else if (canAdd() && !hasAdded()) {
          <button type="button" class="link link--add" (click)="startAdd()">
            <ss-icon name="plus" [size]="16" /> Add text
          </button>
        }
        @if (fit(); as f) {
          @if (!f.fits) {
            <div class="warning" role="alert">
              <ss-icon name="alert" [size]="20" />
              <div>
                <p class="warning__title">The new text does not fit</p>
                <p>
                  You can still save. The text will be cut or overlap, and the Layout check will
                  show a warning until you shorten it.
                </p>
              </div>
            </div>
          } @else if (f.shrunk) {
            <p class="hint">The text will be made a little smaller to fit.</p>
          }
        }
      </div>
      <p class="foot">
        Only the words change. The layout, colours and font stay. When you save, the
        {{
          noun() === 'screen'
            ? 'page is built and checked again at all three widths'
            : 'slide is built and checked again'
        }}, and you can undo it.
      </p>
    </aside>
  `,
  styles: `
    :host {
      display: block;
      min-height: 0;
      border-left: 1px solid var(--color-border);
      background: var(--color-surface);
    }
    .panel {
      display: flex;
      flex-direction: column;
      height: 100%;
    }
    .head {
      padding: var(--space-4) var(--space-4) var(--space-2);
    }
    h2 {
      font: 600 14px/1.4 var(--font-sans);
    }
    .head p,
    .hint,
    .foot {
      font: 400 12px/1.5 var(--font-sans);
      color: var(--color-text-secondary);
    }
    .fields {
      flex: 1;
      display: grid;
      align-content: start;
      gap: var(--space-4);
      padding: var(--space-2) var(--space-4) var(--space-4);
      overflow-y: auto;
    }
    .field {
      display: grid;
      gap: var(--space-2);
    }
    label {
      font: 600 14px/1.4 var(--font-sans);
    }
    .field__head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: var(--space-2);
    }
    .link {
      display: inline-flex;
      align-items: center;
      gap: var(--space-1);
      padding: 2px var(--space-1);
      border: 0;
      border-radius: var(--radius-sm);
      background: none;
      color: var(--color-brand-primary);
      font: 600 12px/1.4 var(--font-sans);
      cursor: pointer;
    }
    .link--add {
      align-self: flex-start;
      display: inline-flex;
      align-items: center;
      gap: 4px;
    }
    .link--remove {
      color: var(--color-error);
    }
    .link--remove:hover {
      background: var(--color-error-tint);
    }
    .link:focus-visible {
      outline: 2px solid var(--color-brand-primary);
    }
    .removed {
      padding: var(--space-2) var(--space-3);
      border: 1px dashed var(--color-border);
      border-radius: var(--radius-md);
      color: var(--color-text-secondary);
      font: 400 12px/1.5 var(--font-sans);
      text-decoration: line-through;
    }
    textarea {
      width: 100%;
      min-height: 40px;
      padding: var(--space-2) var(--space-3);
      border: 1px solid var(--color-border);
      border-radius: var(--radius-md);
      background: var(--color-surface);
      color: var(--color-text);
      font: 400 14px/1.5 var(--font-sans);
      resize: vertical;
      field-sizing: content;
    }
    textarea:focus-visible {
      outline: none;
      border: 2px solid var(--color-brand-primary);
      padding: calc(var(--space-2) - 1px) calc(var(--space-3) - 1px);
    }
    .warning {
      display: flex;
      gap: var(--space-2);
      padding: var(--space-3);
      border-radius: var(--radius-md);
      background: var(--color-warning-tint);
      color: var(--color-warning);
      font: 400 12px/1.5 var(--font-sans);
    }
    .warning__title {
      font-weight: 600;
    }
    .foot {
      padding: var(--space-4);
      border-top: 1px solid var(--color-border);
    }
  `,
})
export class EditTextPanel {
  readonly fields = input.required<TextField[]>();
  /** New text by field path. A field that is not in the draft shows its saved text. */
  readonly draft = input.required<Partial<Record<string, string>>>();
  readonly fit = input<TextFit | null>(null);
  readonly noun = input('slide');
  /** "Slide 4 · Steps layout" */
  readonly where = input('');
  /** Add text is offered: not on a title slide or a quiz, which have no place for it. */
  readonly canAdd = input(true);
  readonly edited = output<{ path: string; value: string }>();
  protected readonly addKey = ADD_TEXT;

  /** One addition per slide or screen: Add text is hidden while the added paragraph is there, and
   * comes back once it is removed. */
  protected hasAdded(): boolean {
    return this.fields().some((f) => f.added && !this.removed(f));
  }

  protected adding(): boolean {
    return this.draft()[ADD_TEXT] !== undefined;
  }

  protected startAdd(): void {
    this.edited.emit({ path: ADD_TEXT, value: '' });
  }

  protected cancelAdd(): void {
    this.edited.emit({ path: ADD_TEXT, value: undefined as unknown as string });
  }

  protected removed(field: TextField): boolean {
    return this.draft()[field.path] === '' && removable(field.path);
  }

  /** Any text but the title and a quiz question. The last one may go too. */
  protected canRemove(field: TextField): boolean {
    return removable(field.path);
  }

  protected remove(field: TextField): void {
    this.edited.emit({ path: field.path, value: '' });
  }

  protected keep(field: TextField): void {
    this.edited.emit({ path: field.path, value: field.value });
  }

  protected valueOf(field: TextField): string {
    return this.draft()[field.path] ?? field.value;
  }

  protected changed(field: TextField): boolean {
    const now = this.draft()[field.path];
    return now !== undefined && now !== field.value;
  }

  protected hint(field: TextField): string {
    if (this.changed(field)) return `Changed · was "${field.value}"`;
    if (field.was !== null && field.was !== undefined) return `Edited · was "${field.was}"`;
    return '';
  }
}
