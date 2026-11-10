import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import { environment } from '../../../environments/environment';
import { Icon } from '../../shared/ui/icon/icon';
import { GUIDES, QUESTIONS, guideText, matches } from './help-content';

/** Figma "Help and guide": search, getting started, topics, common questions, contact. */
@Component({
  selector: 'ss-help-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, Icon],
  templateUrl: './help-page.html',
  styleUrl: './help-page.css',
})
export class HelpPage {
  protected readonly query = signal('');
  protected readonly supportEmail = environment.supportEmail;

  protected readonly starts = computed(() =>
    GUIDES.filter((g) => g.kind === 'start' && matches(this.query(), ...guideText(g))),
  );
  protected readonly topics = computed(() =>
    GUIDES.filter((g) => g.kind === 'topic' && matches(this.query(), ...guideText(g))),
  );
  protected readonly questions = computed(() =>
    QUESTIONS.filter((q) => matches(this.query(), q.question, q.answer)),
  );
  protected readonly nothing = computed(
    () => !this.starts().length && !this.topics().length && !this.questions().length,
  );

  protected search(event: Event): void {
    this.query.set((event.target as HTMLInputElement).value.slice(0, 100));
  }
}
