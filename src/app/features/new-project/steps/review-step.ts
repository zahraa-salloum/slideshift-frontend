import { ChangeDetectionStrategy, Component, computed, effect, inject } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { catchError, debounceTime, of, switchMap } from 'rxjs';

import { TemplatesApi } from '../../../core/data/templates.api';
import { WizardApi } from '../../../core/data/wizard.api';
import { templateName } from '../../../core/models/template.model';
import { WorkspaceStore } from '../../../core/data/workspace.store';
import { formatMoney } from '../../../shared/utils/format';
import { WizardStore } from '../wizard.store';

const SOURCE = {
  slides: 'colours from your slides',
  course: 'course colours',
  palette: 'a ready made palette',
  custom: 'custom colours',
};
const LEVEL = { faithful: 'Faithful', light: 'Light changes', rich: 'Rich changes' };

/** Step 6: everything at a glance, what will be sent, and the expected cost. */
@Component({
  selector: 'ss-review-step',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink],
  templateUrl: './review-step.html',
  styleUrls: ['./step.css', './review-step.css'],
})
export class ReviewStep {
  protected readonly store = inject(WizardStore);
  private readonly api = inject(WizardApi);
  private readonly workspace = inject(WorkspaceStore);
  private readonly templatesApi = inject(TemplatesApi);
  private readonly slideTemplates = toSignal(this.templatesApi.list('slides'), {
    initialValue: [],
  });
  private readonly lessonTemplates = toSignal(this.templatesApi.list('lesson'), {
    initialValue: [],
  });

  protected readonly course = computed(
    () => this.workspace.courses()?.find((c) => c.id === this.store.courseId()) ?? null,
  );
  protected readonly figureMode = computed(() =>
    this.store.mode() === 'slides'
      ? this.store.slidesAi().figure_mode
      : this.store.lessonAi().figure_mode,
  );

  protected readonly pictures = computed(
    () => (this.store.mode() === 'slides' ? this.store.slidesAi() : this.store.lessonAi()).pictures,
  );

  protected readonly rows = computed(() => {
    const look = this.store.look();
    const lookText =
      (this.store.mode() === 'slides'
        ? `${templateName(look.slides_look, this.slideTemplates())} template`
        : `${templateName(look.lesson_template, this.lessonTemplates())} template`) +
      ` · ${SOURCE[look.color_source]} · ${look.font}`;
    const p = this.pictures();
    const kinds =
      p.kinds.length === 2 ? 'photos and drawings' : p.kinds[0] === 'photo' ? 'photos' : 'drawings';
    const figures =
      (this.figureMode() === 'keep' ? 'figures kept as pictures' : 'figures rebuilt as diagrams') +
      (p.mode === 'replace'
        ? ` · ${kinds} replaced by AI${p.approval ? ', you approve each one' : ''}`
        : '');
    let ai: string;
    if (this.store.mode() === 'slides') {
      const s = this.store.slidesAi();
      const quiz = s.layouts.includes('quiz') ? '' : ' (no quiz)';
      ai = `${LEVEL[s.change_level]} · ${s.layouts.length} of 7 layouts${quiz} · ${figures}`;
    } else {
      const l = this.store.lessonAi();
      ai =
        `${l.structure === 'free' ? 'AI may regroup slides' : 'original slides kept'} · ` +
        `${l.components.length} of 13 components · ${figures}`;
    }
    const deck = this.store.deck();
    return [
      { label: 'Mode', value: this.store.modeLabel(), step: 'mode' },
      {
        label: 'Project',
        value: `${this.store.title()} · ${this.course()?.code ?? ''}`,
        step: 'upload',
      },
      {
        label: 'Deck',
        value: `${deck?.original_name ?? ''} · ${this.store.selectedCount()} of ${deck?.slide_count ?? 0} slides`,
        step: 'slides',
      },
      { label: 'Look', value: lookText, step: 'look' },
      { label: 'AI options', value: ai, step: 'ai' },
    ];
  });

  private readonly estimateInput = computed(() => ({
    mode: this.store.mode(),
    slide_count: Math.max(1, this.store.selectedCount()),
    figure_count: this.store.figureCount(),
    figure_mode: this.figureMode(),
    picture_mode: this.pictures().mode,
  }));

  protected readonly estimate = toSignal(
    toObservable(this.estimateInput).pipe(
      debounceTime(100),
      switchMap((body) => this.api.estimate(body).pipe(catchError(() => of(null)))),
    ),
    { initialValue: null },
  );
  protected readonly cost = computed(() => {
    const e = this.estimate();
    if (!e) return null;
    const low = formatMoney(e.low_usd);
    const high = formatMoney(e.high_usd);
    return low === high ? low : `${low} to ${high}`;
  });

  constructor() {
    effect(() => {
      this.store.saveAsDefault();
      this.store.save();
    });
  }

  protected money(usd: string): string {
    return formatMoney(usd);
  }

  protected setDefault(event: Event): void {
    this.store.saveAsDefault.set((event.target as HTMLInputElement).checked);
  }
}
