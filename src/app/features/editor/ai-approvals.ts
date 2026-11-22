import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';

import { AI_TEXT_LABEL, AiText } from '../../core/models/editor.model';
import { Icon } from '../../shared/ui/icon/icon';

/**
 * "Needs your approval": text the model wrote itself on this slide or screen. The pipeline
 * labels it on the page; approving it is the lecturer's decision, saved with the project.
 */
@Component({
  selector: 'ss-ai-approvals',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Icon],
  template: `
    <div class="row">
      <h3>Needs your approval</h3>
      <span>{{ waiting().length }}</span>
    </div>
    @for (text of texts(); track text.id) {
      <div class="item" [class.item--done]="text.approved">
        <p class="kind">
          <ss-icon [name]="text.approved ? 'check-circle' : 'sparkle'" [size]="16" />
          {{ text.from_slides ? 'Quiz question · from the slides' : label[text.kind] }}{{
            text.approved && !text.from_slides ? ' · approved' : ''
          }}
        </p>
        <p class="text">{{ text.text }}</p>
        <div class="actions">
          @if (text.from_slides) {
            <!-- nothing to approve -->
          } @else if (text.approved) {
            <button type="button" class="link" [disabled]="busy()" (click)="revoke.emit(text.id)">
              Take back approval
            </button>
          } @else {
            <button
              type="button"
              class="approve"
              [disabled]="busy()"
              (click)="approve.emit(text.id)"
            >
              Approve
            </button>
          }
          @if (text.kind === 'question') {
            <button
              type="button"
              class="link remove"
              [disabled]="busy()"
              (click)="removeQuestion.emit(text.text)"
            >
              Remove question
            </button>
          }
        </div>
      </div>
    }
    @if (waiting().length) {
      <p class="hint">
        To reword or remove it, use Edit text or describe the change under "Change this {{ noun() }}".
      </p>
    }
  `,
  styles: `
    :host {
      display: block;
      margin-top: var(--space-6);
    }
    .row {
      display: flex;
      justify-content: space-between;
      margin-bottom: var(--space-2);
      font: 400 12px/1.4 var(--font-sans);
      color: var(--color-text-secondary);
    }
    h3 {
      font: 600 12px/1.4 var(--font-sans);
    }
    .item {
      margin-bottom: var(--space-2);
      padding: var(--space-3);
      border-radius: var(--radius-md);
      background: var(--color-warning-tint);
    }
    .item--done {
      background: var(--color-success-tint);
    }
    .kind {
      display: flex;
      align-items: center;
      gap: var(--space-1);
      font: 600 12px/1.4 var(--font-sans);
      color: var(--color-warning);
    }
    .item--done .kind {
      color: var(--color-success);
    }
    .text {
      margin: var(--space-2) 0 var(--space-3);
      font: 400 14px/1.4 var(--font-sans);
      overflow-wrap: anywhere;
    }
    .actions {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--space-4);
    }
    .approve {
      height: 32px;
      padding: 0 var(--space-3);
      border: 1px solid var(--color-brand-primary);
      border-radius: var(--radius-md);
      background: var(--color-surface);
      color: var(--color-brand-primary);
      font: 600 12px/1 var(--font-sans);
      cursor: pointer;
    }
    .link {
      padding: 0;
      border: 0;
      background: none;
      color: var(--color-brand-primary);
      font: 600 12px/1.4 var(--font-sans);
      cursor: pointer;
    }
    .hint {
      font: 400 12px/1.4 var(--font-sans);
      color: var(--color-text-secondary);
    }
  `,
})
export class AiApprovals {
  readonly texts = input.required<AiText[]>();
  readonly noun = input('slide');
  readonly busy = input(false);
  readonly approve = output<string>();
  readonly revoke = output<string>();
  /** The text of a quiz question to take out of the quiz (row 278). */
  readonly removeQuestion = output<string>();

  protected readonly label = AI_TEXT_LABEL;
  protected readonly waiting = computed(() => this.texts().filter((t) => !t.approved));
}
