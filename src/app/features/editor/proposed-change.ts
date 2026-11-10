import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';

import { PatchPreview } from '../../core/models/editor.model';
import { Button } from '../../shared/ui/button/button';
import { Icon } from '../../shared/ui/icon/icon';
import { PageFrame } from '../../shared/ui/page-frame/page-frame';
import { StatusBadge } from '../../shared/ui/status-badge/status-badge';
import { checkSummary } from './editor-page';

/**
 * Figma "Editor · Lesson · Proposed change": what the lecturer asked, the slide or screen now
 * and as proposed, and whether the checks pass. Nothing changes until "Accept change", and a
 * change that fails a check can not be accepted.
 */
@Component({
  selector: 'ss-proposed-change',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Button, Icon, PageFrame, StatusBadge],
  templateUrl: './proposed-change.html',
  styleUrl: './proposed-change.css',
})
export class ProposedChange {
  readonly patch = input.required<PatchPreview>();
  readonly lesson = input(false);
  readonly number = input(0);
  readonly beforeUrl = input.required<string>();
  readonly afterUrl = input.required<string>();
  readonly busy = input(false);
  readonly accepted = output<void>();
  readonly rejected = output<void>();

  protected readonly noun = computed(() => (this.lesson() ? 'screen' : 'slide'));
  protected readonly checkSummary = checkSummary;
}
