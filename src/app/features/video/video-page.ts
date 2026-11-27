import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';
import { CdkMenu, CdkMenuItem, CdkMenuTrigger } from '@angular/cdk/menu';
import { Title } from '@angular/platform-browser';
import { Router, RouterLink } from '@angular/router';

import { ProjectsApi } from '../../core/data/projects.api';
import { VideoApi } from '../../core/data/video.api';
import { toApiError } from '../../core/http/api-error';
import { Project } from '../../core/models/project.model';
import {
  VideoAiText,
  VideoChapter,
  VideoChapterState,
  VideoCheck,
  VideoProject,
} from '../../core/models/video.model';
import { Alert } from '../../shared/ui/alert/alert';
import { Button } from '../../shared/ui/button/button';
import { Icon } from '../../shared/ui/icon/icon';
import { IconButton } from '../../shared/ui/icon-button/icon-button';
import { IconName } from '../../shared/ui/icon/icons';
import { PageFrame } from '../../shared/ui/page-frame/page-frame';
import { BadgeStatus, StatusBadge } from '../../shared/ui/status-badge/status-badge';

const STATE: Record<VideoChapterState, { icon: IconName; word: string }> = {
  pass: { icon: 'check-circle', word: 'Ready' },
  review: { icon: 'alert', word: 'Needs review' },
  fail: { icon: 'x-circle', word: 'No video' },
  working: { icon: 'loader', word: 'Being made' },
  waiting: { icon: 'loader', word: 'Waiting' },
};

/** The player page's own size (video_render.py): it is scaled down to fit the centre. */
const PLAYER_W = 1100;
const PLAYER_H = 790;
const AI_PICTURE = /^AI generated image:\s*/i;

type Tab = 'review' | 'checks' | 'script';

/** "1:05" from 65 seconds. */
export function clock(seconds: number | null): string {
  if (seconds === null || seconds === undefined) return '';
  const s = Math.round(seconds);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** Checks that need a look first (fail, then warn), then the rest. */
export function orderedChecks(checks: VideoCheck[]): VideoCheck[] {
  const rank: Record<string, number> = { fail: 0, warn: 1, skipped: 3, pass: 2 };
  return [...checks].sort((a, b) => (rank[a.status] ?? 2) - (rank[b.status] ?? 2));
}

/** An AI picture to approve ("AI generated image: Course Introduction") or an explanation. */
export function isAiPicture(t: VideoAiText): boolean {
  return AI_PICTURE.test(t.text);
}

/**
 * A Video project, laid out like the slides editor: the chapters on the left (as the slides are),
 * the chapter's player in the centre, and a review panel on the right (what to approve, the checks,
 * what the voice says). The player is the chapter's own page, served by the API and sandboxed.
 */
@Component({
  selector: 'ss-video-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink,
    CdkMenu,
    CdkMenuItem,
    CdkMenuTrigger,
    Alert,
    Button,
    Icon,
    IconButton,
    PageFrame,
    StatusBadge,
  ],
  template: `
    <header class="top editor-top">
      <a ssIconButton icon="arrow-left" label="Back to My projects" routerLink="/projects"></a>
      <div class="top__title">
        <h1 class="top__name">{{ video()?.title ?? project()?.title ?? 'Video' }}</h1>
        <p class="top__meta">{{ meta() }}</p>
      </div>
      @if (video()) {
        <ss-status-badge [status]="badge().status" [label]="badge().label" />
      }
      <div class="top__actions">
        @if (current(); as c) {
          @if (c.has_player) {
            <button ssButton variant="primary" type="button" [cdkMenuTriggerFor]="downloads">
              <ss-icon name="download" [size]="20" /><span class="btn-label">Download</span>
            </button>
          }
        }
      </div>
    </header>

    <ng-template #downloads>
      @if (current(); as c) {
        <div class="menu menu--wide" cdkMenu>
          <p class="menu__meta menu__caption">Chapter {{ c.number }}: {{ c.title }}</p>
          @if (c.has_mp4) {
            <a class="menu__item" cdkMenuItem [href]="fileUrl(c, 'mp4', true)">
              <span class="menu__icon"><ss-icon name="video" [size]="20" /></span>
              <span><span class="menu__label">Video (MP4)</span>
                <span class="menu__meta">Plays anywhere. No questions or click to read more.</span></span>
            </a>
          }
          <a class="menu__item" cdkMenuItem [href]="fileUrl(c, 'html', true)">
            <span class="menu__icon"><ss-icon name="monitor" [size]="20" /></span>
            <span><span class="menu__label">Interactive page (HTML)</span>
              <span class="menu__meta">The player with questions. Opens in any browser.</span></span>
          </a>
          <a class="menu__item" cdkMenuItem [href]="fileUrl(c, 'srt', true)">
            <span class="menu__icon"><ss-icon name="file" [size]="20" /></span>
            <span><span class="menu__label">Captions (.srt)</span>
              <span class="menu__meta">What the voice says, with times.</span></span>
          </a>
        </div>
      }
    </ng-template>

    @if (error()) {
      <div class="center-msg"><ss-alert tone="error">{{ error() }}</ss-alert></div>
    } @else if (!video()) {
      <div class="center-msg" aria-busy="true" aria-label="Loading the videos">
        <div class="skeleton"></div>
      </div>
    } @else {
      <div class="layout">
        <nav class="list" aria-label="Chapters">
          <div class="list__head"><h2>Chapters</h2></div>
          <ol role="list">
            @for (c of video()!.chapters; track c.number) {
              <li>
                <button
                  type="button"
                  class="row"
                  [class.row--on]="c.number === current()?.number"
                  [attr.aria-current]="c.number === current()?.number ? 'true' : null"
                  (click)="pick(c.number)"
                >
                  <span class="row__number">{{ c.number }}</span>
                  <span class="row__text">
                    <span class="row__title">{{ c.title }}</span>
                    <span class="row__kind">
                      <ss-icon [name]="state[c.state].icon" [size]="16" [class]="'state--' + c.state" />
                      {{ word(c) }}{{ c.seconds ? ' · ' + clock(c.seconds) : '' }}
                    </span>
                  </span>
                </button>
              </li>
            }
          </ol>
        </nav>

        <main class="canvas" id="video-main">
          @if (current(); as c) {
            <div class="bar">
              <span class="bar__title">Chapter {{ c.number }}: {{ c.title }}</span>
              <span class="bar__spacer"></span>
              <span class="bar__meta">
                <ss-icon [name]="state[c.state].icon" [size]="16" [class]="'state--' + c.state" />
                {{ word(c) }}{{ c.seconds ? ' · ' + clock(c.seconds) : '' }}
              </span>
            </div>
            <div class="stage">
              @if (c.has_player) {
                <div class="player">
                  <ss-page-frame
                    [src]="fileUrl(c, 'html')"
                    [label]="'Video of chapter ' + c.number + ': ' + c.title"
                    [width]="playerW"
                    [height]="playerH"
                  />
                </div>
                <p class="hint">
                  Press Play. Questions wait for an answer. Click a part marked + to read more.
                  @if (!c.has_mp4) { The MP4 is switched off for this project. }
                </p>
              } @else {
                <ss-alert tone="error">{{ c.note || 'This chapter has no video.' }}</ss-alert>
              }
            </div>
          }
        </main>

        @if (current(); as c) {
          <aside class="inspector" aria-label="Review">
            <div class="tabs" role="tablist" aria-label="Review">
              <button type="button" role="tab" class="tab" [class.tab--on]="tab() === 'review'"
                      [attr.aria-selected]="tab() === 'review'" (click)="tab.set('review')">
                To approve{{ toApprove(c) ? ' (' + toApprove(c) + ')' : '' }}
              </button>
              <button type="button" role="tab" class="tab" [class.tab--on]="tab() === 'checks'"
                      [attr.aria-selected]="tab() === 'checks'" (click)="tab.set('checks')">
                Checks{{ problems(c) ? ' (' + problems(c) + ')' : '' }}
              </button>
              <button type="button" role="tab" class="tab" [class.tab--on]="tab() === 'script'"
                      [attr.aria-selected]="tab() === 'script'" (click)="tab.set('script')">
                Script
              </button>
            </div>

            <div class="inspector__body" role="tabpanel">
              @switch (tab()) {
                @case ('review') {
                  @if (!c.ai_texts.length) {
                    <p class="empty">Nothing to approve. Every word in this video comes from your slides.</p>
                  }
                  @if (explanations(c).length) {
                    <h3 class="small">Explanations in the AI's own words</h3>
                    <p class="note">Shown in the video with an "AI added" tag.</p>
                    <ul class="ai" role="list">
                      @for (t of explanations(c); track t.id) {
                        <li class="ai__item" [class.ai__item--ok]="t.approved">
                          <p class="ai__text">“{{ t.text }}”</p>
                          <div class="ai__row">
                            <span class="note">Part {{ t.beat }}</span>
                            @if (t.approved) {
                              <button ssButton size="sm" variant="ghost" type="button" [disabled]="busy()"
                                      (click)="decide(c, t.id, false)">Take back</button>
                            } @else {
                              <button ssButton size="sm" variant="primary" type="button" [disabled]="busy()"
                                      (click)="decide(c, t.id, true)">Approve</button>
                            }
                          </div>
                        </li>
                      }
                    </ul>
                  }
                  @if (pictures(c).length) {
                    <h3 class="small small--gap">Pictures made by AI</h3>
                    <p class="note">Check that each one shows the right thing.</p>
                    <ul class="ai" role="list">
                      @for (t of pictures(c); track t.id) {
                        <li class="ai__item" [class.ai__item--ok]="t.approved">
                          <div class="ai__row">
                            <span class="ai__text"><ss-icon name="image" [size]="16" /> {{ pictureName(t) }}</span>
                            @if (t.approved) {
                              <button ssButton size="sm" variant="ghost" type="button" [disabled]="busy()"
                                      (click)="decide(c, t.id, false)">Take back</button>
                            } @else {
                              <button ssButton size="sm" variant="primary" type="button" [disabled]="busy()"
                                      (click)="decide(c, t.id, true)">Approve</button>
                            }
                          </div>
                        </li>
                      }
                    </ul>
                  }
                }
                @case ('checks') {
                  <ul class="checks" role="list">
                    @for (check of checks(c); track check.name) {
                      <li [class]="'check check--' + check.status">
                        @if (check.status !== 'pass' && check.findings.length) {
                          <details>
                            <summary>
                              <ss-icon [name]="checkIcon(check)" [size]="16" [class]="'mark--' + check.status" />
                              <span><strong>{{ check.label }}</strong><span class="check__sum">{{ check.summary }}</span></span>
                            </summary>
                            <ul class="findings">
                              @for (f of check.findings.slice(0, 8); track $index) {
                                <li>{{ f }}</li>
                              }
                            </ul>
                          </details>
                        } @else {
                          <div class="check__line">
                            <ss-icon [name]="checkIcon(check)" [size]="16" [class]="'mark--' + check.status" />
                            <span><strong>{{ check.label }}</strong><span class="check__sum">{{ check.summary }}</span></span>
                          </div>
                        }
                      </li>
                    }
                  </ul>
                }
                @case ('script') {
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
                }
              }
            </div>
          </aside>
        }
      </div>
    }
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      height: 100dvh;
      background: var(--color-surface);
    }
    .top {
      display: flex;
      align-items: center;
      gap: var(--space-4);
      height: var(--topbar-height);
      padding: 0 var(--space-6) 0 var(--space-4);
      border-bottom: 1px solid var(--color-border);
      flex-shrink: 0;
    }
    .top__title {
      min-width: 0;
    }
    .top__name {
      font: 600 14px/1.4 var(--font-sans);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .top__meta {
      font: 400 12px/1.4 var(--font-sans);
      color: var(--color-text-secondary);
    }
    .top__actions {
      display: flex;
      align-items: center;
      gap: var(--space-3);
      margin-left: auto;
    }
    .center-msg {
      max-width: 960px;
      width: 100%;
      margin: var(--space-6) auto;
      padding: 0 var(--space-6);
    }
    .skeleton {
      height: 480px;
      border-radius: var(--radius-lg);
      background: var(--color-skeleton);
    }
    .layout {
      display: grid;
      grid-template-columns: var(--sidebar-width) minmax(0, 1fr) 360px;
      flex: 1;
      min-height: 0;
    }
    @media (max-width: 1100px) {
      .layout {
        grid-template-columns: minmax(0, 1fr);
        overflow-y: auto;
      }
      .list {
        border-right: 0;
        border-bottom: 1px solid var(--color-border);
      }
      .inspector {
        border-left: 0;
        border-top: 1px solid var(--color-border);
      }
    }
    .list {
      position: relative;
      overflow-y: auto;
      padding: var(--space-4);
      border-right: 1px solid var(--color-border);
    }
    .list__head {
      margin: 0 0 var(--space-2) var(--space-2);
    }
    .list__head h2 {
      font: 600 14px/1.4 var(--font-sans);
    }
    .list ol {
      display: grid;
      gap: var(--space-1);
      margin: 0;
      padding: 0;
      list-style: none;
    }
    .row {
      display: flex;
      align-items: center;
      gap: var(--space-2);
      width: 100%;
      min-height: 56px;
      padding: var(--space-2);
      border: 0;
      border-radius: var(--radius-md);
      background: none;
      color: inherit;
      font: inherit;
      text-align: left;
      cursor: pointer;
    }
    .row:hover {
      background: var(--color-hover);
    }
    .row--on,
    .row--on:hover {
      background: var(--color-info-tint);
    }
    .row__number {
      width: 20px;
      text-align: center;
      font: 400 12px/1 var(--font-sans);
      color: var(--color-text-secondary);
    }
    .row__text {
      display: grid;
      min-width: 0;
      flex: 1;
    }
    .row__title {
      font: 400 14px/1.4 var(--font-sans);
      overflow: hidden;
      display: -webkit-box;
      -webkit-line-clamp: 2;
      -webkit-box-orient: vertical;
    }
    .row--on .row__title {
      font-weight: 600;
    }
    .row__kind {
      display: flex;
      align-items: center;
      gap: 4px;
      font: 400 12px/1.4 var(--font-sans);
      color: var(--color-text-secondary);
    }
    .state--pass,
    .mark--pass {
      color: var(--color-success);
    }
    .state--review,
    .mark--warn {
      color: var(--color-warning);
    }
    .state--fail,
    .mark--fail {
      color: var(--color-error);
    }
    .mark--skipped {
      color: var(--color-text-secondary);
    }
    .canvas {
      display: flex;
      flex-direction: column;
      min-width: 0;
      min-height: 0;
      background: var(--color-page-background);
    }
    .bar {
      display: flex;
      align-items: center;
      gap: var(--space-2);
      min-height: 56px;
      padding: var(--space-2) var(--space-6);
      border-bottom: 1px solid var(--color-border);
      background: var(--color-surface);
    }
    .bar__title {
      font: 600 14px/1.4 var(--font-sans);
      color: var(--color-brand-black);
    }
    .bar__spacer {
      flex: 1;
    }
    .bar__meta {
      display: flex;
      align-items: center;
      gap: 4px;
      font: 400 12px/1.4 var(--font-sans);
      color: var(--color-text-secondary);
    }
    .stage {
      flex: 1;
      overflow-y: auto;
      padding: var(--space-6);
    }
    /* The player fits the centre: never wider than the space, never taller than the window. */
    .player {
      width: 100%;
      max-width: min(100%, calc((100dvh - var(--topbar-height) - 56px - 120px) * ${PLAYER_W / PLAYER_H}));
      margin: 0 auto;
      border: 1px solid var(--color-border);
      border-radius: var(--radius-md);
      overflow: hidden;
      background: var(--color-surface);
    }
    .hint {
      max-width: 720px;
      margin: var(--space-3) auto 0;
      text-align: center;
      font: 400 12px/1.5 var(--font-sans);
      color: var(--color-text-secondary);
    }
    .inspector {
      display: flex;
      flex-direction: column;
      min-height: 0;
      border-left: 1px solid var(--color-border);
    }
    .tabs {
      display: flex;
      gap: var(--space-6);
      padding: 0 var(--space-4);
      border-bottom: 1px solid var(--color-border);
      flex-shrink: 0;
    }
    .tab {
      height: 48px;
      padding: 0 var(--space-1);
      border: 0;
      border-bottom: 2px solid transparent;
      background: none;
      color: var(--color-text-secondary);
      font: inherit;
      cursor: pointer;
    }
    .tab--on {
      border-bottom-color: var(--color-brand-primary);
      color: var(--color-brand-primary);
      font-weight: 600;
    }
    .inspector__body {
      flex: 1;
      overflow-y: auto;
      padding: var(--space-4);
    }
    .small {
      margin-bottom: var(--space-1);
      font: 600 12px/1.4 var(--font-sans);
      color: var(--color-text-secondary);
    }
    .small--gap {
      margin-top: var(--space-6);
    }
    .note,
    .empty {
      margin-bottom: var(--space-2);
      font: 400 12px/1.5 var(--font-sans);
      color: var(--color-text-secondary);
    }
    .ai {
      display: grid;
      gap: var(--space-2);
      margin: 0;
      padding: 0;
      list-style: none;
    }
    .ai__item {
      display: grid;
      gap: var(--space-2);
      padding: var(--space-3);
      border-radius: var(--radius-md);
      background: var(--color-warning-tint);
    }
    .ai__item--ok {
      background: var(--color-success-tint);
    }
    .ai__text {
      display: flex;
      align-items: center;
      gap: var(--space-2);
      font: 400 14px/1.5 var(--font-sans);
    }
    .ai__row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: var(--space-2);
    }
    .checks {
      display: grid;
      gap: var(--space-2);
      margin: 0;
      padding: 0;
      list-style: none;
    }
    .check {
      padding: var(--space-2) var(--space-3);
      border-radius: var(--radius-md);
      background: var(--color-page-background);
      font: 400 13px/1.5 var(--font-sans);
    }
    .check--fail {
      background: var(--color-error-tint, var(--color-warning-tint));
    }
    .check--warn {
      background: var(--color-warning-tint);
    }
    .check summary,
    .check__line {
      display: flex;
      gap: var(--space-2);
      align-items: flex-start;
      cursor: default;
    }
    .check summary {
      cursor: pointer;
    }
    .check ss-icon {
      flex: none;
      margin-top: 2px;
    }
    .check__sum {
      display: block;
      color: var(--color-text-secondary);
    }
    .findings {
      margin: var(--space-2) 0 0 var(--space-6);
      padding-left: var(--space-3);
      color: var(--color-text-secondary);
    }
    .script {
      padding-left: var(--space-5, 20px);
      font: 400 14px/1.6 var(--font-sans);
    }
    .script li + li {
      margin-top: var(--space-2);
    }
    .tag {
      display: inline-block;
      padding: 0 6px;
      border-radius: var(--radius-sm);
      background: var(--color-warning-tint);
      font-size: 12px;
      font-weight: 700;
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
  protected readonly tab = signal<Tab>('review');
  protected readonly state = STATE;
  protected readonly clock = clock;
  protected readonly playerW = PLAYER_W;
  protected readonly playerH = PLAYER_H;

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
  protected readonly meta = computed(() => {
    const chapters = this.video()?.chapters ?? [];
    if (!chapters.length) return 'Video';
    const n = chapters.length;
    return `Video · ${n} ${n === 1 ? 'chapter' : 'chapters'} · ${this.readyCount()} ready`;
  });
  protected readonly badge = computed<{ status: BadgeStatus; label: string }>(() => {
    const chapters = this.video()?.chapters ?? [];
    const failed = chapters.filter((c) => c.state === 'fail').length;
    if (failed) return { status: 'failed', label: `${failed} ${failed === 1 ? 'chapter' : 'chapters'} failed` };
    if (chapters.some((c) => c.state === 'working' || c.state === 'waiting'))
      return { status: 'processing', label: 'Being made' };
    if (this.waitingCount()) return { status: 'needs_review', label: 'Needs review' };
    return { status: 'passed', label: 'Ready' };
  });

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
      next: (video) => {
        this.video.set(video);
        const first = video.chapters[0];
        if (first && !first.ai_texts.some((t) => !t.approved)) this.tab.set('checks');
      },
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

  /** A chapter whose video failed its checks still has a player: say so, not "No video". */
  protected word(c: VideoChapter): string {
    return c.state === 'fail' && c.has_player ? 'Failed checks' : STATE[c.state].word;
  }

  protected pick(number: number): void {
    this.selected.set(number);
  }

  protected explanations(c: VideoChapter): VideoAiText[] {
    return c.ai_texts.filter((t) => !isAiPicture(t));
  }

  protected pictures(c: VideoChapter): VideoAiText[] {
    return c.ai_texts.filter(isAiPicture);
  }

  protected pictureName(t: VideoAiText): string {
    return t.text.replace(AI_PICTURE, '');
  }

  protected toApprove(c: VideoChapter): number {
    return c.ai_texts.filter((t) => !t.approved).length;
  }

  protected checks(c: VideoChapter): VideoCheck[] {
    return orderedChecks(c.checks);
  }

  protected problems(c: VideoChapter): number {
    return c.checks.filter((check) => check.status === 'fail' || check.status === 'warn').length;
  }

  protected checkIcon(check: VideoCheck): IconName {
    if (check.status === 'pass') return 'check-circle';
    if (check.status === 'fail') return 'x-circle';
    return 'alert';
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
