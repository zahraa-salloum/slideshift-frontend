import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';
import { Title } from '@angular/platform-browser';
import { Router, RouterLink } from '@angular/router';

import { ProjectsApi } from '../../core/data/projects.api';
import { VideoApi } from '../../core/data/video.api';
import { toApiError } from '../../core/http/api-error';
import { Project } from '../../core/models/project.model';
import { VideoChapter, VideoChapterState, VideoProject } from '../../core/models/video.model';
import { Alert } from '../../shared/ui/alert/alert';
import { Button } from '../../shared/ui/button/button';
import { Icon } from '../../shared/ui/icon/icon';
import { IconName } from '../../shared/ui/icon/icons';
import { PageFrame } from '../../shared/ui/page-frame/page-frame';

const STATE: Record<VideoChapterState, { icon: IconName; word: string }> = {
  pass: { icon: 'check-circle', word: 'Ready' },
  review: { icon: 'alert', word: 'Needs review' },
  fail: { icon: 'x-circle', word: 'No video' },
  working: { icon: 'loader', word: 'Being made' },
  waiting: { icon: 'loader', word: 'Waiting' },
};

/** "1:05" from 65 seconds. */
export function clock(seconds: number | null): string {
  if (seconds === null || seconds === undefined) return '';
  const s = Math.round(seconds);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/**
 * A Video project: one narrated, animated video for each chapter. The player is the chapter's own
 * page (served by the API, sandboxed); this page lists the chapters, shows each one's checks and
 * script, lets the lecturer approve the explanations in the AI's own words, and downloads the files.
 */
@Component({
  selector: 'ss-video-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, Alert, Button, Icon, PageFrame],
  template: `
    <div class="page">
      <nav class="crumbs" aria-label="Breadcrumb">
        <a routerLink="/projects">My projects</a>
        <span aria-hidden="true">/</span>
        <span>{{ project()?.title ?? 'Video' }}</span>
      </nav>

      @if (error()) {
        <ss-alert tone="error">{{ error() }}</ss-alert>
      } @else if (!video()) {
        <div class="skeleton" aria-busy="true" aria-label="Loading the videos"></div>
      } @else {
        <header class="page-header">
          <h1 class="text-h1">{{ video()!.title }}</h1>
          <p class="text-secondary">
            {{ video()!.chapters.length }} {{ video()!.chapters.length === 1 ? 'chapter' : 'chapters' }}
            · {{ readyCount() }} ready{{ waitingCount() ? ' · ' + waitingCount() + ' need your review' : '' }}
          </p>
        </header>

        <div class="layout">
          <ol class="chapters" role="list" aria-label="Chapters">
            @for (c of video()!.chapters; track c.number) {
              <li>
                <button
                  type="button"
                  class="chapter"
                  [class.chapter--on]="c.number === current()?.number"
                  [attr.aria-current]="c.number === current()?.number ? 'true' : null"
                  (click)="selected.set(c.number)"
                >
                  <span class="chapter__n">{{ c.number }}</span>
                  <span class="chapter__body">
                    <span class="chapter__title">{{ c.title }}</span>
                    <span class="chapter__meta">
                      <ss-icon [name]="state[c.state].icon" [size]="16" [class]="'mark mark--' + c.state" />
                      {{ state[c.state].word }}{{ c.seconds ? ' · ' + clock(c.seconds) : '' }}
                    </span>
                  </span>
                </button>
              </li>
            }
          </ol>

          @if (current(); as c) {
            <section class="main" [attr.aria-label]="'Chapter ' + c.number">
              @if (c.has_player) {
                <ss-page-frame
                  [src]="fileUrl(c, 'html')"
                  [label]="'Video of chapter ' + c.number + ': ' + c.title"
                  [width]="1100"
                  [height]="790"
                />
                <p class="hint">
                  Press Play. Click a part marked + to read more. Questions wait for an answer.
                </p>
                <div class="downloads">
                  @if (c.has_mp4) {
                    <a ssButton variant="primary" [href]="fileUrl(c, 'mp4', true)">
                      <ss-icon name="download" [size]="20" /> MP4
                    </a>
                  }
                  <a ssButton [href]="fileUrl(c, 'html', true)">
                    <ss-icon name="download" [size]="20" /> Interactive page (HTML)
                  </a>
                  <a ssButton [href]="fileUrl(c, 'srt', true)">
                    <ss-icon name="download" [size]="20" /> Captions (.srt)
                  </a>
                </div>
              } @else {
                <ss-alert tone="error">{{ c.note || 'This chapter has no video.' }}</ss-alert>
              }
              @if (c.note && c.has_player) {
                <p class="hint">{{ c.note }}</p>
              }

              @if (c.ai_texts.length) {
                <section class="block" aria-labelledby="ai-title">
                  <h2 id="ai-title" class="text-h3">Explanations in the AI's own words</h2>
                  <p class="hint">Shown in the video as AI added. Approve each one before you share it.</p>
                  <ul class="ai" role="list">
                    @for (t of c.ai_texts; track t.id) {
                      <li class="ai__item" [class.ai__item--ok]="t.approved">
                        <span class="ai__text">“{{ t.text }}” <span class="hint">(beat {{ t.beat }})</span></span>
                        @if (t.approved) {
                          <button ssButton size="sm" variant="ghost" type="button" [disabled]="busy()"
                                  (click)="decide(c, t.id, false)">Take back</button>
                        } @else {
                          <button ssButton size="sm" variant="primary" type="button" [disabled]="busy()"
                                  (click)="decide(c, t.id, true)">Approve</button>
                        }
                      </li>
                    }
                  </ul>
                </section>
              }

              <section class="block" aria-labelledby="checks-title">
                <h2 id="checks-title" class="text-h3">Checks</h2>
                <ul class="checks" role="list">
                  @for (check of c.checks; track check.name) {
                    <li [class]="'check check--' + check.status">
                      <strong>{{ check.label }}</strong> · {{ check.summary }}
                      @if (check.status !== 'pass' && check.findings.length) {
                        <ul>
                          @for (f of check.findings.slice(0, 5); track $index) {
                            <li>{{ f }}</li>
                          }
                        </ul>
                      }
                    </li>
                  }
                </ul>
              </section>

              @if (c.script.length) {
                <details class="block">
                  <summary class="text-h3">What the voice says</summary>
                  <ol class="script">
                    @for (beat of c.script; track $index) {
                      <li>
                        {{ beat.say }}
                        @if (beat.explain) {
                          <span class="tag">AI added</span> {{ beat.explain }}
                        }
                      </li>
                    }
                  </ol>
                </details>
              }
            </section>
          }
        </div>
      }
    </div>
  `,
  styles: `
    .page {
      max-width: 1400px;
      margin: 0 auto;
      padding: var(--space-6);
    }
    .crumbs {
      display: flex;
      gap: var(--space-2);
      margin-bottom: var(--space-4);
      font-size: 14px;
    }
    .layout {
      display: grid;
      grid-template-columns: 280px 1fr;
      gap: var(--space-6);
      align-items: start;
    }
    @media (max-width: 900px) {
      .layout {
        grid-template-columns: 1fr;
      }
    }
    .chapters {
      display: grid;
      gap: var(--space-2);
      margin: 0;
      padding: 0;
      list-style: none;
    }
    .chapter {
      display: flex;
      gap: var(--space-3);
      width: 100%;
      padding: var(--space-3);
      border: 1px solid var(--color-border);
      border-radius: var(--radius-md);
      background: var(--color-surface);
      color: inherit;
      font: inherit;
      text-align: left;
      cursor: pointer;
    }
    .chapter--on {
      border: 2px solid var(--color-brand-primary);
      padding: calc(var(--space-3) - 1px);
    }
    .chapter__n {
      display: grid;
      place-items: center;
      flex: none;
      width: 28px;
      height: 28px;
      border-radius: 50%;
      background: var(--color-info-tint);
      color: var(--color-brand-primary);
      font-weight: 700;
    }
    .chapter__body {
      display: grid;
      gap: 2px;
    }
    .chapter__title {
      font-weight: 600;
    }
    .chapter__meta {
      display: flex;
      align-items: center;
      gap: var(--space-1);
      color: var(--color-text-secondary);
      font-size: 13px;
    }
    .mark--pass {
      color: var(--color-success);
    }
    .mark--review {
      color: var(--color-warning);
    }
    .mark--fail {
      color: var(--color-error);
    }
    .hint {
      color: var(--color-text-secondary);
      font-size: 13px;
    }
    .downloads {
      display: flex;
      flex-wrap: wrap;
      gap: var(--space-2);
      margin: var(--space-2) 0 var(--space-6);
    }
    .block {
      margin-bottom: var(--space-6);
    }
    .ai {
      display: grid;
      gap: var(--space-2);
      margin: var(--space-2) 0 0;
      padding: 0;
      list-style: none;
    }
    .ai__item {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: var(--space-3);
      padding: var(--space-3);
      border-radius: var(--radius-md);
      background: var(--color-warning-tint);
    }
    .ai__item--ok {
      background: var(--color-success-tint);
    }
    .checks {
      display: grid;
      gap: var(--space-2);
      margin: var(--space-2) 0 0;
      padding: 0;
      list-style: none;
    }
    .check {
      padding: var(--space-2) var(--space-3);
      border-left: 4px solid var(--color-success);
      background: var(--color-surface);
      font-size: 14px;
    }
    .check--warn {
      border-left-color: var(--color-warning);
    }
    .check--fail {
      border-left-color: var(--color-error);
    }
    .check--skipped {
      border-left-color: var(--color-border);
    }
    .script {
      line-height: 1.6;
    }
    .tag {
      display: inline-block;
      padding: 0 6px;
      border-radius: var(--radius-sm);
      background: var(--color-warning-tint);
      font-size: 12px;
      font-weight: 700;
    }
    .skeleton {
      height: 480px;
      border-radius: var(--radius-lg);
      background: var(--color-skeleton);
    }
  `,
})
export class VideoPage implements OnInit {
  /** Route parameter. */
  readonly id = input.required<string>();

  private readonly api = inject(VideoApi);
  private readonly projects = inject(ProjectsApi);
  private readonly router = inject(Router);
  private readonly title = inject(Title);

  protected readonly project = signal<Project | null>(null);
  protected readonly video = signal<VideoProject | null>(null);
  protected readonly error = signal<string | null>(null);
  protected readonly busy = signal(false);
  protected readonly selected = signal<number | null>(null);
  protected readonly state = STATE;
  protected readonly clock = clock;

  protected readonly current = computed<VideoChapter | null>(() => {
    const chapters = this.video()?.chapters ?? [];
    return chapters.find((c) => c.number === this.selected()) ?? chapters[0] ?? null;
  });
  protected readonly readyCount = computed(
    () => (this.video()?.chapters ?? []).filter((c) => c.state === 'pass' || c.state === 'review').length,
  );
  protected readonly waitingCount = computed(
    () => (this.video()?.chapters ?? []).filter((c) => c.state === 'review').length,
  );

  ngOnInit(): void {
    const id = this.id();
    this.projects.get(id).subscribe({
      next: (project) => {
        this.project.set(project);
        this.title.setTitle(`${project.title} · SlideShift`);
        if (project.status === 'processing') {
          void this.router.navigate(['/projects', id, 'progress'], { replaceUrl: true });
        }
      },
      error: (e: unknown) => this.error.set(toApiError(e).message),
    });
    this.api.get(id).subscribe({
      next: (video) => this.video.set(video),
      error: (e: unknown) => {
        const err = toApiError(e);
        if (err.code === 'result_not_ready') {
          void this.router.navigate(['/projects', id, 'progress'], { replaceUrl: true });
        } else {
          this.error.set(err.message);
        }
      },
    });
  }

  protected fileUrl(c: VideoChapter, kind: 'html' | 'mp4' | 'srt', download = false): string {
    return this.api.fileUrl(this.id(), c.number, kind, this.video()!.page_token, download);
  }

  protected decide(c: VideoChapter, textId: string, approve: boolean): void {
    this.busy.set(true);
    this.api.decide(this.id(), c.number, textId, approve).subscribe({
      next: (video) => {
        this.video.set(video);
        this.busy.set(false);
      },
      error: (e: unknown) => {
        this.error.set(toApiError(e).message);
        this.busy.set(false);
      },
    });
  }
}
