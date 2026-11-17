import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

import {
  CreativeSettings,
  CreativeTheme,
  MAX_CREATIVE_PICTURES,
  THEME_LABEL,
  THEME_TEXT_CHARS,
} from '../../../core/models/course.model';
import { ChoiceCard } from '../choice-card/choice-card';
import { Icon } from '../icon/icon';

let nextId = 0;

/**
 * Figma "Creative slides · 5 AI options": how much text to keep, how many slides, the AI pictures
 * (most allowed, theme, the theme in the lecturer's words, approval) and the deck's own pictures.
 * Used by the wizard and Course defaults.
 */
@Component({
  selector: 'ss-creative-options',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ChoiceCard, Icon],
  template: `
    <fieldset class="group">
      <legend>Your text</legend>
      <p class="hint">
        New slides are written from the text of your deck. The slide order and count may change.
      </p>
      <div class="stack" [class.row]="wide()">
        <ss-choice-card
          [name]="id + '-text'"
          value="most"
          title="Keep almost all of it (recommended)"
          description="Every point appears, maybe shortened or merged. The editor lists anything left out."
          [checked]="value().text === 'most'"
          (picked)="set({ text: 'most' })"
        />
        <ss-choice-card
          [name]="id + '-text'"
          value="main"
          title="Keep the main points"
          description="Fewer, shorter slides. Details are left out and listed in the editor so you can add them back."
          [checked]="value().text === 'main'"
          (picked)="set({ text: 'main' })"
        />
      </div>
    </fieldset>

    <fieldset class="group">
      <legend>How many slides</legend>
      <p class="hint">Creative decks are not one slide per slide.</p>
      <div class="stack" [class.row]="wide()">
        <ss-choice-card
          [name]="id + '-count'"
          value="auto"
          title="Let the AI decide (recommended)"
          [description]="autoText()"
          [checked]="value().slide_count === null"
          (picked)="set({ slide_count: null })"
        />
        <ss-choice-card
          [name]="id + '-count'"
          value="fixed"
          title="About this many slides"
          description="The AI aims for your number and may go a few over or under."
          [checked]="value().slide_count !== null"
          (picked)="set({ slide_count: value().slide_count ?? suggestedCount() })"
        >
          @if (value().slide_count !== null) {
            <label class="inline">
              <span class="sr-only">Number of slides</span>
              <input
                type="number"
                min="3"
                max="200"
                [value]="value().slide_count"
                (change)="setCount($event)"
              />
              slides
            </label>
          }
        </ss-choice-card>
      </div>
    </fieldset>

    <fieldset class="group">
      <legend>AI pictures</legend>
      <p class="hint">
        New pictures for the slides that need one. The AI never draws text, charts or diagrams.
      </p>
      <div class="stack" [class.row]="wide()">
        <ss-choice-card
          [name]="id + '-pictures'"
          value="none"
          title="No AI pictures"
          description="Only your text and the pictures from your slides. No extra cost."
          [checked]="value().pictures === 0"
          (picked)="set({ pictures: 0 })"
        />
        <ss-choice-card
          [name]="id + '-pictures'"
          value="add"
          title="Add AI pictures"
          description="Made in the theme you choose. One image model call per picture. You approve each one."
          [checked]="value().pictures > 0"
          (picked)="set({ pictures: value().pictures || 8 })"
        />
      </div>

      @if (value().pictures > 0) {
        <div class="box">
          <div class="inner">
            <span class="label" [id]="id + '-many'">How many pictures</span>
            <p class="hint">
              The AI uses as many as the slides need, up to this number. A slide gets at most one.
            </p>
            <div class="stepper-row">
              Up to
              <span class="stepper" role="group" [attr.aria-labelledby]="id + '-many'">
                <button
                  type="button"
                  aria-label="One picture less"
                  [disabled]="value().pictures <= 1"
                  (click)="set({ pictures: value().pictures - 1 })"
                >
                  −
                </button>
                <output aria-live="polite">{{ value().pictures }}</output>
                <button
                  type="button"
                  aria-label="One picture more"
                  [disabled]="value().pictures >= max"
                  (click)="set({ pictures: value().pictures + 1 })"
                >
                  +
                </button>
              </span>
              {{ value().pictures === 1 ? 'picture' : 'pictures' }}
            </div>
            <p class="hint">{{ countHint() }}</p>
          </div>

          <div class="inner">
            <span class="label" [id]="id + '-theme'">Picture theme</span>
            <p class="hint">The look of every AI picture in this deck.</p>
            <div class="segmented" role="group" [attr.aria-labelledby]="id + '-theme'">
              @for (theme of themes; track theme) {
                <button
                  type="button"
                  class="segment"
                  [class.segment--on]="value().theme === theme"
                  [attr.aria-pressed]="value().theme === theme"
                  (click)="set({ theme })"
                >
                  {{ label[theme] }}
                </button>
              }
            </div>
            <label class="label" [for]="id + '-words'">Describe the theme (optional)</label>
            <textarea
              [id]="id + '-words'"
              rows="2"
              [attr.maxlength]="chars"
              placeholder="Calm university campus scenes, soft morning light"
              [value]="value().theme_text"
              (input)="setWords($event)"
            ></textarea>
            <p class="hint">
              Only used for the pictures, never for your text ·
              {{ value().theme_text.length }} of {{ chars }} characters
            </p>
          </div>

          <label class="check">
            <input
              type="checkbox"
              [checked]="value().approval"
              (change)="set({ approval: checked($event) })"
            />
            <span>
              Ask me before using each AI picture
              <small
                >They wait in the editor next to their slide. Until you approve one, the slide shows
                no picture.</small
              >
            </span>
          </label>

          @if (note()) {
            <p class="note"><ss-icon name="sparkle" [size]="16" /> {{ note() }}</p>
          }
        </div>
      }
    </fieldset>

    <fieldset class="group">
      <legend>Pictures from your slides</legend>
      <p class="hint">Photos, charts and diagrams that were on your slides.</p>
      <div class="stack" [class.row]="wide()">
        <ss-choice-card
          [name]="id + '-own'"
          value="keep"
          title="Keep them with their text"
          description="Each one goes on the new slide about the same idea. They do not count toward your AI pictures."
          [checked]="value().own_pictures === 'keep'"
          (picked)="set({ own_pictures: 'keep' })"
        />
        <ss-choice-card
          [name]="id + '-own'"
          value="drop"
          title="Leave them out"
          description="The new slides use only your text and AI pictures."
          [checked]="value().own_pictures === 'drop'"
          (picked)="set({ own_pictures: 'drop' })"
        />
      </div>
    </fieldset>
  `,
  styleUrl: './creative-options.css',
})
export class CreativeOptions {
  readonly value = input.required<CreativeSettings>();
  /** Slides selected in the wizard, for the hints. 0: unknown (Course defaults). */
  readonly slideCount = input(0);
  /** One line under the picture options, such as what they cost at most. */
  readonly note = input('');
  /** Two choices side by side (Course defaults) instead of one above the other. */
  readonly wide = input(false);
  readonly changed = output<CreativeSettings>();

  protected readonly id = `creative-${nextId++}`;
  protected readonly max = MAX_CREATIVE_PICTURES;
  protected readonly chars = THEME_TEXT_CHARS;
  protected readonly themes = Object.keys(THEME_LABEL) as CreativeTheme[];
  protected readonly label = THEME_LABEL;

  protected autoText(): string {
    const n = this.slideCount();
    if (!n) return 'About one slide per idea.';
    const low = Math.max(3, Math.round(n * 0.45));
    const high = Math.max(low + 2, Math.round(n * 0.7));
    return `About one slide per idea. Your ${n} slides usually become ${low} to ${high}.`;
  }

  protected suggestedCount(): number {
    const n = this.slideCount();
    return n ? Math.max(3, Math.round(n * 0.6)) : 20;
  }

  protected countHint(): string {
    const n = this.slideCount();
    const most = `You can choose up to ${MAX_CREATIVE_PICTURES}.`;
    return n
      ? `Your deck has ${n} slides. Most creative decks use 6 to 12 pictures. ${most}`
      : most;
  }

  protected set(change: Partial<CreativeSettings>): void {
    this.changed.emit({ ...this.value(), ...change });
  }

  protected setCount(event: Event): void {
    const n = Math.round(Number((event.target as HTMLInputElement).value));
    if (Number.isFinite(n)) this.set({ slide_count: Math.min(200, Math.max(3, n)) });
  }

  protected setWords(event: Event): void {
    this.set({
      theme_text: (event.target as HTMLTextAreaElement).value.slice(0, THEME_TEXT_CHARS),
    });
  }

  protected checked(event: Event): boolean {
    return (event.target as HTMLInputElement).checked;
  }
}
