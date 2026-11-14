import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';

import { AdminApi } from '../../core/data/admin.api';
import { ApiError } from '../../core/http/api-error';
import { ModelOption, ModelSettings } from '../../core/models/admin.model';
import { Alert } from '../../shared/ui/alert/alert';
import { Button } from '../../shared/ui/button/button';
import { ChoiceCard } from '../../shared/ui/choice-card/choice-card';
import { AdminContext, SETTINGS_KEY } from './admin-context';
import { parseLimit } from './admin-format';

/** Figma "Admin · Models": the default model, the picture model and the monthly limit. */
@Component({
  selector: 'ss-admin-models',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Alert, Button, ChoiceCard],
  template: `
    @if (loadError(); as message) {
      <ss-alert tone="error">{{ message }}</ss-alert>
    } @else if (settings(); as s) {
      @if (s.provider === 'mock') {
        <ss-alert tone="info">
          This server runs the offline mock model, so it is the only model listed. Set
          SLIDESHIFT_PIPELINE_PROVIDER to gemini on the server to choose a Gemini model.
        </ss-alert>
      } @else if (s.list_error) {
        <ss-alert tone="warning">
          {{ s.list_error }} These are the saved models; new Gemini models show once it answers.
        </ss-alert>
      }
      @if (s.provider === 'gemini' || s.image_provider === 'gemini') {
        <p class="listed" role="status">
          <span>{{ listedText() }}</span>
          <button type="button" class="link" [disabled]="checking()" (click)="checkAgain()">
            {{ checking() ? 'Checking…' : 'Check again' }}
          </button>
        </p>
      }
      <form (submit)="save($event)" novalidate>
        <section class="ss-card" aria-labelledby="default-model">
          <h2 id="default-model" class="text-h1">Default model</h2>
          <p class="intro">
            Used for planning, repairs and reading figures, unless a lecturer has their own model in
            Users.
          </p>
          <div class="choices" role="radiogroup" aria-labelledby="default-model">
            @for (model of s.models; track model.id) {
              <ss-choice-card
                name="pipeline_model"
                [value]="model.id"
                [title]="model.label + (model.recommended ? ' (recommended)' : '')"
                [description]="textModel(model)"
                [checked]="model.id === pipeline()"
                [disabled]="!model.available"
                (picked)="pipeline.set($event)"
              />
            }
          </div>
        </section>

        <section class="ss-card" aria-labelledby="image-model">
          <h2 id="image-model" class="text-h1">Model for new AI pictures</h2>
          <p class="intro">Used only when a lecturer presses New picture with AI.</p>
          <div class="choices" role="radiogroup" aria-labelledby="image-model">
            @for (model of s.image_models; track model.id) {
              <ss-choice-card
                name="image_model"
                [value]="model.id"
                [title]="model.label"
                [description]="imageModel(model)"
                [checked]="model.id === image()"
                [disabled]="!model.available"
                (picked)="image.set($event)"
              />
            }
          </div>
        </section>

        <section class="ss-card" aria-labelledby="limit">
          <h2 id="limit" class="text-h1">Monthly limit</h2>
          <p class="intro">
            Each lecturer can spend up to this much each month. It resets on the 1st. You can raise
            it for one lecturer in Users.
          </p>
          <div class="limit">
            <div>
              <label class="field-label" for="limit-input">Limit per lecturer (USD)</label>
              <input
                id="limit-input"
                class="input"
                inputmode="decimal"
                maxlength="9"
                [value]="limit()"
                [attr.aria-invalid]="limitInvalid() ? 'true' : null"
                [attr.aria-describedby]="limitInvalid() ? 'limit-error' : 'limit-note'"
                (input)="limit.set($any($event.target).value)"
              />
            </div>
            <p id="limit-note" class="muted">{{ counts() }}</p>
          </div>
          @if (limitInvalid()) {
            <p id="limit-error" class="error" role="alert">
              Enter an amount between 0.01 and 10000, like 20 or 20.50.
            </p>
          }
        </section>

        @if (saveError(); as message) {
          <ss-alert tone="error">{{ message }}</ss-alert>
        }
        <div class="actions">
          <p class="muted" role="status">
            {{
              saved()
                ? 'Saved. New runs use these settings.'
                : 'Changes apply to new runs. Runs already going keep their model.'
            }}
          </p>
          <button ssButton variant="primary" type="submit" [disabled]="pending() || !changed()">
            Save changes
          </button>
        </div>
      </form>
    } @else {
      <div class="loading" aria-busy="true" aria-label="Loading model settings">
        <span class="loading__row"></span>
        <span class="loading__block"></span>
      </div>
    }
  `,
  styleUrls: ['./admin-page.css', './admin-models.css'],
})
export class AdminModels {
  private readonly api = inject(AdminApi);

  private readonly context = inject(AdminContext);

  protected readonly settings = signal<ModelSettings | null>(null);
  protected readonly loadError = signal<string | null>(null);
  protected readonly saveError = signal<string | null>(null);
  protected readonly pending = signal(false);
  protected readonly saved = signal(false);
  protected readonly pipeline = signal('');
  protected readonly image = signal('');
  protected readonly limit = signal('');
  protected readonly checking = signal(false);
  protected readonly listedText = computed(() => {
    const s = this.settings();
    if (!s?.listed_at) return 'Saved model list.';
    const time = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit' }).format(
      new Date(s.listed_at),
    );
    return `Models Gemini offers, checked at ${time}. New ones without a price can not be chosen yet.`;
  });

  protected readonly limitInvalid = computed(() => parseLimit(this.limit()) === null);
  protected readonly changed = computed(() => {
    const s = this.settings();
    if (!s) return false;
    return (
      this.pipeline() !== s.pipeline_model ||
      this.image() !== s.image_model ||
      parseLimit(this.limit()) !== Number(s.monthly_limit_usd).toFixed(2)
    );
  });
  protected readonly counts = computed(() => {
    const s = this.settings();
    if (!s) return '';
    const model = s.users_with_own_model;
    const limit = s.users_with_own_limit;
    return `${model} ${model === 1 ? 'person has' : 'people have'} their own model, ${limit} ${limit === 1 ? 'has' : 'have'} their own limit.`;
  });

  constructor() {
    const remembered = this.context.recall<ModelSettings>(SETTINGS_KEY);
    if (remembered) this.apply(remembered);
    this.api.settings().subscribe({
      // A fresh copy replaces the remembered one, unless the form was already changed.
      next: (s) => (this.changed() ? this.settings.set(s) : this.apply(s)),
      error: (e: ApiError) => this.loadError.set(e.message),
    });
  }

  /** Asks Gemini for its model list now. The form keeps what was changed in it. */
  protected checkAgain(): void {
    this.checking.set(true);
    this.api.settings(true).subscribe({
      next: (s) => {
        this.checking.set(false);
        if (this.changed()) this.settings.set(s);
        else this.apply(s);
      },
      error: (e: ApiError) => {
        this.checking.set(false);
        this.loadError.set(e.message);
      },
    });
  }

  protected textModel(model: ModelOption): string {
    if (!model.available) return model.note;
    const price =
      model.input_price !== null
        ? `$${model.input_price.toFixed(2)} / $${(model.output_price ?? 0).toFixed(2)} per million tokens.`
        : 'No price listed.';
    return [price, model.note].filter(Boolean).join(' ');
  }

  protected imageModel(model: ModelOption): string {
    if (!model.available) return model.note;
    const price =
      model.price_per_image !== null
        ? `$${model.price_per_image} per picture.`
        : 'No price listed.';
    return [price, model.note].filter(Boolean).join(' ');
  }

  protected save(event: Event): void {
    event.preventDefault();
    const limit = parseLimit(this.limit());
    if (limit === null || this.pending()) return;
    this.pending.set(true);
    this.saveError.set(null);
    this.saved.set(false);
    this.api
      .saveSettings({
        pipeline_model: this.pipeline(),
        image_model: this.image(),
        monthly_limit_usd: limit,
      })
      .subscribe({
        next: (s) => {
          this.apply(s);
          this.pending.set(false);
          this.saved.set(true);
        },
        error: (e: ApiError) => {
          this.pending.set(false);
          this.saveError.set(e.message);
        },
      });
  }

  private apply(s: ModelSettings): void {
    this.context.remember(SETTINGS_KEY, s);
    this.settings.set(s);
    this.pipeline.set(s.pipeline_model);
    this.image.set(s.image_model);
    this.limit.set(Number(s.monthly_limit_usd).toFixed(2));
  }
}
