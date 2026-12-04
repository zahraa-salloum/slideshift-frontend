import { ChangeDetectionStrategy, Component, computed, effect, inject } from '@angular/core';
import { slidesChoices } from '../../../core/models/project.model';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { catchError, debounceTime, of, switchMap } from 'rxjs';

import { TemplatesApi } from '../../../core/data/templates.api';
import { WizardApi } from '../../../core/data/wizard.api';
import {
  CreativeSettings,
  DEFAULT_PICTURES,
  THEME_LABEL,
  cleanThemeText,
} from '../../../core/models/course.model';
import { templateName } from '../../../core/models/template.model';
import { WorkspaceStore } from '../../../core/data/workspace.store';
import { COMPONENT_OPTIONS, LAYOUT_OPTIONS } from '../../../shared/ui/ai-options/ai-options';
import { formatMoney } from '../../../shared/utils/format';
import { WizardStore } from '../wizard.store';

const SOURCE = {
  slides: 'colours from your slides',
  course: 'course colours',
  palette: 'a ready made palette',
  custom: 'custom colours',
};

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
  /** Creative slides and PDF to Slides keep the deck's figures as pictures and replace none of them. */
  protected readonly figureMode = computed(() =>
    this.store.mode() === 'creative' || this.store.mode() === 'pdf_slides'
      ? 'keep'
      : slidesChoices(this.store.mode())
        ? this.store.slidesAi().figure_mode
        : this.store.lessonAi().figure_mode,
  );

  protected readonly pictures = computed(() =>
    this.store.mode() === 'creative' || this.store.mode() === 'pdf_slides'
      ? DEFAULT_PICTURES
      : (slidesChoices(this.store.mode()) ? this.store.slidesAi() : this.store.lessonAi()).pictures,
  );

  protected readonly rows = computed(() => {
    const video = this.store.mode() === 'video' ? this.store.videoAi() : null;
    const look = this.store.look();
    const lookText =
      (this.store.slideBased()
        ? `${templateName(look.slides_look, this.slideTemplates())} template`
        : `${templateName(look.lesson_template, this.lessonTemplates())} template`) +
      ` · ${SOURCE[look.color_source]} · ${look.font}`;
    const p = this.pictures();
    const kinds =
      p.kinds.length === 2 ? 'photos and drawings' : p.kinds[0] === 'photo' ? 'photos' : 'drawings';
    const figures =
      (this.figureMode() === 'keep' ? 'figures kept as pictures' : 'figures rebuilt as diagrams') +
      (p.mode === 'replace'
        ? ` · ${kinds} replaced by AI${p.approval ? ', you approve each one' : ''}` +
          (p.remove_background ? ', backgrounds removed' : '')
        : '');
    let ai: string;
    if (video) {
      ai = (video.mp4 ?? video.animation !== 'illustrated') ? 'Interactive player and MP4' : 'Interactive player';
    } else if (this.store.mode() === 'creative') {
      ai = creativeSummary(this.store.creativeAi(), this.store.selectedCount());
    } else if (slidesChoices(this.store.mode())) {
      const s = this.store.slidesAi();
      const quiz = s.layouts.includes('quiz') ? '' : ' (no quiz)';
      ai = `${chosenOf(s.layouts.length, 'layouts')}${quiz} · ${figures}`;
    } else {
      const l = this.store.lessonAi();
      ai =
        `AI may regroup slides · ` + `${chosenOf(l.components.length, 'components')} · ${figures}`;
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
        value: `${deck?.original_name ?? ''} · ${this.store.countText()} (of ${deck?.slide_count ?? 0})`,
        step: 'slides',
      },
      video
        ? {
            label: 'Video setup',
            value: `${video.minutes} min max per chapter · ${video.voice === 'edge_emma' ? 'Emma' : 'Ava'}`,
            step: 'look',
          }
        : { label: 'Look', value: lookText, step: 'look' },
      { label: video ? 'Playback' : 'AI options', value: ai, step: video ? 'look' : 'ai' },
    ];
  });

  private readonly estimateInput = computed(() => ({
    mode: this.store.mode(),
    slide_count: Math.max(1, this.store.expectedSlides()),
    figure_count: this.store.figureCount(),
    figure_mode: this.figureMode(),
    picture_mode: this.pictures().mode,
    picture_count: this.store.mode() === 'creative' ? this.store.creativeAi().pictures : 0,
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

/** The AI options of creative slides in one line, as in the Figma Review step. */
/**
 * "5 of 9 layouts": the total is the real list's length (row 266). It was typed in as 7, so after
 * cards and key point were added the review said "9 of 7 layouts".
 */
export function chosenOf(count: number, what: 'layouts' | 'components'): string {
  const total = (what === 'layouts' ? LAYOUT_OPTIONS : COMPONENT_OPTIONS).length;
  return `${count} of ${total} ${what}`;
}

export function creativeSummary(c: CreativeSettings, slides: number): string {
  const text = c.text === 'most' ? 'Keep almost all of the text' : 'Keep the main points';
  const count =
    c.slide_count === null
      ? `the AI decides how many slides${slides ? ` (about ${Math.max(3, Math.round(slides * 0.45))} to ${Math.max(5, Math.round(slides * 0.7))})` : ''}`
      : `about ${c.slide_count} slides`;
  const clean = cleanThemeText(c.theme_text);
  const words = clean ? `: "${clean}"` : '';
  const pictures =
    c.pictures === 0
      ? 'no AI pictures'
      : `up to ${c.pictures} AI ${c.pictures === 1 ? 'picture' : 'pictures'}, ${THEME_LABEL[c.theme]}${words}` +
        (c.approval ? ' · you approve each picture' : '') +
        (c.remove_background ? ' · backgrounds removed' : '');
  const own = 'your pictures left out';
  return `${text} · ${count} · ${pictures} · ${own}`;
}
