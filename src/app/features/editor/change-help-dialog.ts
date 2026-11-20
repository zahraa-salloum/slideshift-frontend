import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';

import { Icon } from '../../shared/ui/icon/icon';
import { IconButton } from '../../shared/ui/icon-button/icon-button';

export interface ChangeHelpData {
  /** "slide" or "screen". */
  noun: string;
  lesson: boolean;
}

/**
 * What Change this slide can and can not do (row 249), as the change prompts allow: the model
 * rewrites only this slide's plan, never its look, and every word must stay from the slides.
 */
@Component({
  selector: 'ss-change-help-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Icon, IconButton],
  template: `
    <header class="head">
      <span class="head__icon" aria-hidden="true"><ss-icon name="help" [size]="20" /></span>
      <div class="head__text">
        <h2>Change this {{ data.noun }}</h2>
        <p>Ask in your own words. The AI rewrites this {{ data.noun }} only.</p>
      </div>
      <button ssIconButton icon="close" label="Close" type="button" (click)="ref.close()"></button>
    </header>
    <div class="body">
      <section class="panel panel--yes">
        <h3><ss-icon name="check-circle" [size]="20" /> It can</h3>
        <ul>
          <li>Reword, shorten or reorder the text</li>
          <li>Change the layout: bullets, steps, cards, a key point, a table, two columns</li>
          <li>Split or join points{{ data.lesson ? ' and screens' : '' }}</li>
        </ul>
      </section>
      <section class="panel panel--no">
        <h3><ss-icon name="x-circle" [size]="20" /> It can not</h3>
        <ul>
          <li>Add content that is not on your slides, or leave content out</li>
          <li>Change colours, fonts or where things sit</li>
          <li>Add or change pictures: use the Pictures tab</li>
          <li>Change any other {{ data.noun }}</li>
        </ul>
      </section>
      <p class="note">
        <ss-icon name="eye" [size]="16" />
        <span>
          You see the result and every check before anything changes, and you can undo it after.
        </span>
      </p>
    </div>
  `,
  styles: `
    :host {
      display: block;
      width: min(520px, calc(100vw - 32px));
      overflow: hidden;
      border-radius: var(--radius-xl);
      background: var(--color-surface);
      box-shadow: var(--shadow-popover);
      font-family: var(--font-sans);
    }
    .head {
      display: flex;
      align-items: flex-start;
      gap: var(--space-3);
      padding: var(--space-6) var(--space-6) var(--space-4);
    }
    .head__icon {
      display: inline-grid;
      place-items: center;
      flex: none;
      width: 40px;
      height: 40px;
      border-radius: var(--radius-md);
      background: var(--color-info-tint);
      color: var(--color-brand-primary);
    }
    .head__text {
      flex: 1;
    }
    h2 {
      margin: 0;
      font: 700 20px/1.3 var(--font-heading);
    }
    .head p {
      margin: var(--space-1) 0 0;
      font-size: 14px;
      color: var(--color-text-secondary);
    }
    .body {
      display: grid;
      gap: var(--space-3);
      padding: 0 var(--space-6) var(--space-6);
    }
    .panel {
      padding: var(--space-4);
      border-radius: var(--radius-lg);
    }
    .panel--yes {
      background: var(--color-success-tint);
    }
    .panel--no {
      background: var(--color-error-tint);
    }
    h3 {
      display: flex;
      align-items: center;
      gap: var(--space-2);
      margin: 0 0 var(--space-2);
      font: 600 15px/1.4 var(--font-sans);
    }
    .panel--yes h3 {
      color: var(--color-success);
    }
    .panel--no h3 {
      color: var(--color-error);
    }
    ul {
      display: grid;
      gap: var(--space-1);
      margin: 0;
      padding-left: 26px;
      font-size: 14px;
      line-height: 1.5;
    }
    .note {
      display: flex;
      align-items: flex-start;
      gap: var(--space-2);
      margin: var(--space-1) 0 0;
      font-size: 13px;
      line-height: 1.5;
      color: var(--color-text-secondary);
    }
    .note ss-icon {
      flex: none;
      margin-top: 2px;
      color: var(--color-brand-primary);
    }
  `,
})
export class ChangeHelpDialog {
  protected readonly data = inject<ChangeHelpData>(DIALOG_DATA);
  protected readonly ref = inject(DialogRef);
}
