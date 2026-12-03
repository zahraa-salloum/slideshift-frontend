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
  VideoStudio,
  VideoClaim,
  VideoReview,
  VideoRevisionAction,
  VisualEdit,
  VideoExport,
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
const PLAYER_W = 1200;
const PLAYER_H = 760; // close to the player's own 1600 by 960 frame: less empty margin around the video
const AI_PICTURE = /^AI generated image:\s*/i;

type Workspace = 'preview' | 'studio' | 'verification';
type Tab = 'review' | 'checks' | 'script' | 'studio' | 'verification';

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

    <!-- One view: the video. The scene studio and the verification center were removed (1 December 2026): they
         confused lecturers and were not ready to rely on. -->

    <ng-template #downloads>
      @if (current(); as c) {
        <div class="menu menu--wide" cdkMenu>
          <p class="menu__meta menu__caption">Chapter {{ c.number }}: {{ c.title }}</p>
          @if (c.has_mp4) {
            <a class="menu__item" cdkMenuItem [href]="fileUrl(c, 'mp4', true)">
              <span class="menu__icon"><ss-icon name="video" [size]="20" /></span>
              <span
                ><span class="menu__label">Video (MP4)</span>
                <span class="menu__meta"
                  >Plays anywhere. No questions or click to read more.</span
                ></span
              >
            </a>
          }
          <a class="menu__item" cdkMenuItem [href]="fileUrl(c, 'html', true)">
            <span class="menu__icon"><ss-icon name="monitor" [size]="20" /></span>
            <span
              ><span class="menu__label">Interactive page (HTML)</span>
              <span class="menu__meta">The player with questions. Opens in any browser.</span></span
            >
          </a>
          <a class="menu__item" cdkMenuItem [href]="fileUrl(c, 'srt', true)">
            <span class="menu__icon"><ss-icon name="file" [size]="20" /></span>
            <span
              ><span class="menu__label">Captions (.srt)</span>
              <span class="menu__meta">What the voice says, with times.</span></span
            >
          </a>
        </div>
      }
    </ng-template>

    @if (error()) {
      <div class="center-msg">
        <ss-alert tone="error">{{ error() }}</ss-alert>
      </div>
    } @else if (!video()) {
      <div class="center-msg" aria-busy="true" aria-label="Loading the videos">
        <div class="skeleton"></div>
      </div>
    } @else {
      <div
        class="layout"
        [class.layout--preview]="workspace() === 'preview'"
        [class.layout--studio]="workspace() === 'studio'"
        [class.layout--verification]="workspace() === 'verification'"
      >
        @if (workspace() === 'studio') {
          <nav class="list scene-rail" aria-label="Scenes">
            @if (current(); as c) {
              <label class="studio-field"
                >Chapter
                <select [value]="c.number" #chapter (change)="pick(+chapter.value)">
                  @for (item of video()!.chapters; track item.number) {
                    <option [value]="item.number">{{ item.title }}</option>
                  }
                </select>
              </label>
              <h2>Scenes</h2>
              <ol>
                @for (beat of c.script; track $index) {
                  <li>
                    <button
                      class="row"
                      type="button"
                      [class.row--on]="sceneNumber() === $index + 1"
                      [attr.aria-current]="sceneNumber() === $index + 1 ? 'step' : null"
                      [disabled]="busy()"
                      (click)="selectScene(c, $index + 1)"
                    >
                      <span class="row__number">{{ $index + 1 }}</span>
                      <span class="row__text">
                        <span class="row__title">{{
                          beat.scene?.title || 'Scene ' + ($index + 1)
                        }}</span>
                        @if (beat.seconds) {
                          <span class="row__kind">{{ beat.seconds.toFixed(1) }} s</span>
                        }
                      </span>
                    </button>
                  </li>
                }
              </ol>
            }
          </nav>
        }
        @if (workspace() !== 'verification') {
          <main class="canvas" id="video-main">
            @if (current(); as c) {
              <div class="bar">
                <div class="bar__heading">
                  <p class="bar__chapter">
                    Chapter {{ c.number }} of {{ video()!.chapters.length }}
                  </p>
                  <h2 class="bar__title">{{ c.title }}</h2>
                </div>
                <span class="bar__spacer"></span>
                <span class="bar__meta">
                  <ss-icon [name]="state[c.state].icon" [size]="16" [class]="'state--' + c.state" />
                  {{ word(c) }}{{ c.seconds ? ' · ' + clock(c.seconds) : '' }}
                </span>
              </div>
              <div class="stage">
                @if (c.has_player) {
                  @let comparison = tab() === 'studio' ? draft() : null;
                  <div [class.studio-compare]="comparison">
                    <div>
                      @if (comparison) {
                        <h3 class="small">Current scene</h3>
                      }
                      <div class="player">
                        <ss-page-frame
                          [src]="studioPlayer(c)"
                          [label]="'Video of chapter ' + c.number + ': ' + c.title"
                          [width]="playerW"
                          [height]="playerH"
                          [nativeViewport]="true"
                        />
                      </div>
                    </div>
                    @if (comparison) {
                      <div>
                        <h3 class="small">Proposed scene</h3>
                        <div class="player">
                          <ss-page-frame
                            [src]="studioPlayer(c, comparison)"
                            label="Proposed scene"
                            [width]="playerW"
                            [height]="playerH"
                            [nativeViewport]="true"
                          />
                        </div>
                      </div>
                    }
                  </div>
                  <p class="hint">
                    Questions pause playback. Select a + marker to explore a detail.
                  </p>
                } @else {
                  <ss-alert tone="error">{{ c.note || 'This chapter has no video.' }}</ss-alert>
                }
              </div>
            }
          </main>
        }

        @if (workspace() !== 'studio') {
          <nav class="list" aria-label="Chapters">
            <div class="list__head">
              <h2>Chapters</h2>
              <span>{{ video()!.chapters.length }}</span>
            </div>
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
                        <ss-icon
                          [name]="state[c.state].icon"
                          [size]="16"
                          [class]="'state--' + c.state"
                        />
                        {{ word(c) }}{{ c.seconds ? ' · ' + clock(c.seconds) : '' }}
                      </span>
                    </span>
                  </button>
                </li>
              }
            </ol>
          </nav>
        }

        @if (current(); as c) {
          <aside
            class="inspector"
            [attr.aria-label]="workspace() === 'studio' ? 'Scene editor' : 'Video review'"
          >
            @if (workspace() !== 'studio') {
              <h2 class="scene-editor-title">Video review</h2>
            } @else {
              <h2 class="scene-editor-title">Scene editor</h2>
            }
            <div class="inspector__body">
              @switch (tab()) {
                @case ('review') {
                  <!-- One notice instead of a card per item (Razan, 2 December 2026): the video is made by AI, here
                       are the remarks, and one button approves them all. -->
                  <div class="made-by-ai">
                    <p class="made-by-ai__title">
                      <ss-icon name="alert" [size]="20" /> This video is made by AI
                    </p>
                    <p class="note">
                      Review the AI-generated narration and illustrations before sharing.
                    </p>
                  </div>
                  @if (remarks(c).length) {
                    <h3 class="small">Remarks</h3>
                    <ul class="remarks" role="list">
                      @for (r of remarks(c); track $index) {
                        <li class="remarks__item" [class.remarks__item--ok]="r.ok">{{ r.text }}</li>
                      }
                    </ul>
                  } @else {
                    <p class="empty">No remarks for this chapter.</p>
                  }
                  @if (toApproveAll()) {
                    <!-- Every chapter, not only the one on screen (Razan, 2 December 2026). -->
                    <button
                      ssButton
                      variant="primary"
                      type="button"
                      class="approve-all"
                      [disabled]="busy()"
                      (click)="approveAll()"
                    >
                      Approve all chapters ({{ toApproveAll() }})
                    </button>
                  } @else if (c.ai_texts.length) {
                    <p class="approved">
                      <ss-icon name="check-circle" [size]="16" /> Every chapter approved
                    </p>
                  }
                  <!-- The checks under what to approve, closed: the evidence the video was checked, one click away
                       (the tabs were removed on 1 December 2026, which hid them). -->
                  <details class="quality">
                    <summary>
                      <span class="quality__title">Quality checks</span>
                      <span class="quality__count">{{ checkCount(c) }}</span>
                    </summary>
                    <ul class="checks" role="list">
                      @for (check of checks(c); track check.name) {
                        <li [class]="'check check--' + check.status">
                          @if (check.status !== 'pass' && check.findings.length) {
                            <details>
                              <summary>
                                <ss-icon
                                  [name]="checkIcon(check)"
                                  [size]="16"
                                  [class]="'mark--' + check.status"
                                />
                                <span
                                  ><strong>{{ check.label }}</strong
                                  ><span class="check__sum">{{ check.summary }}</span></span
                                >
                              </summary>
                              <ul class="findings">
                                @for (f of check.findings.slice(0, 8); track $index) {
                                  <li>{{ f }}</li>
                                }
                              </ul>
                            </details>
                          } @else {
                            <div class="check__line">
                              <ss-icon
                                [name]="checkIcon(check)"
                                [size]="16"
                                [class]="'mark--' + check.status"
                              />
                              <span
                                ><strong>{{ check.label }}</strong
                                ><span class="check__sum">{{ check.summary }}</span></span
                              >
                            </div>
                          }
                        </li>
                      }
                    </ul>
                  </details>
                }
                @case ('checks') {
                  <ul class="checks" role="list">
                    @for (check of checks(c); track check.name) {
                      <li [class]="'check check--' + check.status">
                        @if (check.status !== 'pass' && check.findings.length) {
                          <details>
                            <summary>
                              <ss-icon
                                [name]="checkIcon(check)"
                                [size]="16"
                                [class]="'mark--' + check.status"
                              />
                              <span
                                ><strong>{{ check.label }}</strong
                                ><span class="check__sum">{{ check.summary }}</span></span
                              >
                            </summary>
                            <ul class="findings">
                              @for (f of check.findings.slice(0, 8); track $index) {
                                <li>
                                  {{ f }}
                                  @if (findingScene(f, c); as beat) {
                                    <button
                                      ssButton
                                      size="sm"
                                      variant="ghost"
                                      (click)="openStudio(c, 'studio', beat)"
                                    >
                                      Edit scene {{ beat }}
                                    </button>
                                  }
                                </li>
                              }
                            </ul>
                          </details>
                        } @else {
                          <div class="check__line">
                            <ss-icon
                              [name]="checkIcon(check)"
                              [size]="16"
                              [class]="'mark--' + check.status"
                            />
                            <span
                              ><strong>{{ check.label }}</strong
                              ><span class="check__sum">{{ check.summary }}</span></span
                            >
                          </div>
                        }
                      </li>
                    }
                  </ul>
                }
                @case ('studio') {
                  @if (studioError()) {
                    <ss-alert tone="error">{{ studioError() }}</ss-alert>
                  }
                  @if (studio(); as review) {
                    @if (highlightedClaim(); as key) {
                      @if (claimById(review, key); as issue) {
                        <div class="scene-finding">
                          <strong>{{ evidenceLabel(issue.evidence) }}</strong>
                          <p>{{ issue.statement }}</p>
                          @if (issue.reason) {
                            <p>{{ issue.reason }}</p>
                          }
                          @if (
                            issue.evidence === 'SOURCE_SUPPORTED' &&
                            !issue.beats.includes(sceneNumber()) &&
                            !review.locked.includes(sceneNumber()) &&
                            issue.review !== 'REJECTED'
                          ) {
                            <button
                              ssButton
                              size="sm"
                              [disabled]="busy()"
                              (click)="propose(c, 'restore_claim', issue.id)"
                            >
                              Preview restored source claim
                            </button>
                          }
                          @for (item of issue.sources; track item.ref) {
                            <p>
                              <strong>Source page {{ item.page }}</strong> {{ item.text }}
                            </p>
                          }
                        </div>
                      }
                    }
                    @if (review.scene_options[sceneNumber() - 1]; as options) {
                      @if (
                        (options.figures.length || options.scattering) &&
                        !review.locked.includes(sceneNumber())
                      ) {
                        <fieldset class="visual-fields">
                          <legend>Illustration</legend>
                          @if (visual().animation !== 'scattering') {
                            <label class="studio-field"
                              >Source figure
                              <select
                                #figure
                                [value]="visual().figure"
                                (change)="editVisual('figure', figure.value)"
                              >
                                <option value="">Choose a figure</option>
                                @for (item of options.figures; track item.id) {
                                  <option [value]="item.id">
                                    {{ item.label }} (page {{ item.page }})
                                  </option>
                                }
                              </select>
                            </label>
                          }
                          <label class="studio-field"
                            >Scene title
                            <input
                              #sceneTitle
                              maxlength="80"
                              [value]="visual().title"
                              (input)="editVisual('title', sceneTitle.value)"
                            />
                          </label>
                          <div class="visual-grid">
                            <label class="studio-field"
                              >Size
                              <select
                                #size
                                [value]="visual().size"
                                (change)="editVisual('size', $any(size.value))"
                              >
                                <option value="standard">Standard</option>
                                <option value="large">Large</option>
                                <option value="wide">Wide</option>
                              </select>
                            </label>
                            <label class="studio-field"
                              >Position
                              <select
                                #place
                                [value]="visual().placement"
                                (change)="editVisual('placement', $any(place.value))"
                              >
                                <option value="left">Left</option>
                                <option value="center">Center</option>
                                <option value="right">Right</option>
                              </select>
                            </label>
                            <label class="studio-field"
                              >Reveal animation
                              <select
                                #motion
                                [value]="visual().animation"
                                (change)="setVisualAnimation($any(motion.value))"
                              >
                                <option value="fade">Fade</option>
                                <option value="slide">Slide up</option>
                                <option value="zoom">Zoom in</option>
                                @if (options.scattering) {
                                  <option value="scattering">Rutherford particle paths</option>
                                }
                              </select>
                            </label>
                            <label class="studio-field"
                              >Title color
                              <select
                                #accent
                                [value]="visual().accent"
                                (change)="editVisual('accent', $any(accent.value))"
                              >
                                <option value="task">Primary</option>
                                <option value="whole">Accent</option>
                                <option value="chalk">Text</option>
                              </select>
                            </label>
                            <label class="studio-field"
                              >Reveal at {{ (visual().reveal * 100).toFixed(0) }}%
                              <input
                                #reveal
                                type="range"
                                min="0"
                                max="0.65"
                                step="0.05"
                                [value]="visual().reveal"
                                (input)="editVisual('reveal', +reveal.value)"
                              />
                            </label>
                            <label class="studio-field"
                              >Reading hold (seconds)
                              <input
                                #hold
                                type="number"
                                min="0"
                                max="12"
                                step="0.5"
                                [value]="visual().hold"
                                (change)="editVisual('hold', +hold.value)"
                              />
                            </label>
                          </div>
                          @if (options.equations.length && visual().animation !== 'scattering') {
                            <label class="studio-field"
                              >Source equation
                              <select
                                #eq
                                [value]="visual().equation"
                                (change)="editVisual('equation', eq.value)"
                              >
                                <option value="">None</option>
                                @for (item of options.equations; track item) {
                                  <option [value]="item">{{ item }}</option>
                                }
                              </select>
                            </label>
                          }
                          <button
                            ssButton
                            size="sm"
                            [disabled]="
                              busy() || (!visual().figure && visual().animation !== 'scattering')
                            "
                            (click)="propose(c, 'visual', '', visual())"
                          >
                            Preview illustration edit
                          </button>
                        </fieldset>
                      }
                    }
                    @if (review.can_revise && c.script.length) {
                      <button
                        ssButton
                        size="sm"
                        variant="ghost"
                        [disabled]="busy()"
                        (click)="toggleSceneLock(c, !review.locked.includes(sceneNumber()))"
                      >
                        {{ review.locked.includes(sceneNumber()) ? 'Unlock scene' : 'Lock scene' }}
                      </button>
                    }
                    @if (
                      review.can_revise &&
                      !review.locked.includes(sceneNumber()) &&
                      c.script[sceneNumber() - 1]?.scene?.claim_ids?.length
                    ) {
                      <label class="studio-field"
                        >Narration
                        <textarea
                          #narration
                          rows="4"
                          maxlength="1200"
                          [value]="sceneText()"
                          (input)="sceneText.set(narration.value)"
                        ></textarea>
                      </label>
                      <div class="studio-actions">
                        <button
                          ssButton
                          size="sm"
                          [disabled]="busy() || !sceneText().trim()"
                          (click)="propose(c, 'narration', sceneText())"
                        >
                          Preview narration
                        </button>
                        <button
                          ssButton
                          size="sm"
                          variant="ghost"
                          [disabled]="busy()"
                          (click)="propose(c, 'source_visual', '')"
                        >
                          Preview source visual
                        </button>
                      </div>
                      @if (hasRejectedClaim(review)) {
                        @if (checkedNarration(review); as replacement) {
                          <button
                            ssButton
                            size="sm"
                            variant="ghost"
                            [disabled]="busy()"
                            (click)="propose(c, 'narration', replacement)"
                          >
                            Preview without rejected claims
                          </button>
                        } @else {
                          <p class="note">
                            This scene needs a surviving checked claim before you can rebuild its
                            narration.
                          </p>
                        }
                      }
                      @if (review.can_prompt) {
                        <label class="studio-field"
                          >Ask Gemini
                          <textarea
                            #prompt
                            rows="2"
                            maxlength="1200"
                            [value]="scenePrompt()"
                            (input)="scenePrompt.set(prompt.value)"
                            placeholder="Use the source diagram and reveal it with a zoom"
                          ></textarea>
                        </label>
                        <button
                          ssButton
                          size="sm"
                          variant="ghost"
                          [disabled]="busy() || !scenePrompt().trim()"
                          (click)="propose(c, 'prompt', scenePrompt())"
                        >
                          Suggest narration
                        </button>
                        @if (
                          (review.scene_options[sceneNumber() - 1]?.figures?.length ?? 0) > 0 ||
                          review.scene_options[sceneNumber() - 1]?.scattering
                        ) {
                          <button
                            ssButton
                            size="sm"
                            variant="ghost"
                            [disabled]="busy() || !scenePrompt().trim()"
                            (click)="propose(c, 'visual_prompt', scenePrompt())"
                          >
                            Suggest visual edit
                          </button>
                        }
                      }
                    }
                    @if (draft(); as revision) {
                      <div class="studio-actions">
                        <button
                          ssButton
                          size="sm"
                          variant="primary"
                          [disabled]="busy()"
                          (click)="applyRevision(c, revision, false)"
                        >
                          Accept preview
                        </button>
                        <button
                          ssButton
                          size="sm"
                          variant="ghost"
                          [disabled]="busy()"
                          (click)="rejectRevision(c, revision)"
                        >
                          Reject proposal
                        </button>
                        <button
                          ssButton
                          size="sm"
                          variant="ghost"
                          [disabled]="busy()"
                          (click)="editProposal()"
                        >
                          Edit proposal
                        </button>
                      </div>
                    }
                    @if (selectedRevision(); as version) {
                      <dl class="change-list">
                        @if (version.before.narration !== version.after.narration) {
                          <dt>Narration</dt>
                          <dd>
                            {{ version.before.narration }} &rarr; {{ version.after.narration }}
                          </dd>
                        }
                        @if (version.after.visual; as change) {
                          <dt>Illustration</dt>
                          <dd>{{ change.size }}, {{ change.placement }}, {{ change.animation }}</dd>
                          @if (change.equation) {
                            <dt>Equation</dt>
                            <dd>{{ change.equation }}</dd>
                          }
                        }
                        <dt>Duration</dt>
                        <dd>{{ version.before.seconds }} s &rarr; {{ version.after.seconds }} s</dd>
                        <dt>Stage check</dt>
                        <dd>{{ version.stage }}</dd>
                      </dl>
                    }
                    @if (review.history.length) {
                      <h3 class="small studio-title">Versions</h3>
                      @if (review.active !== 'original') {
                        <button
                          ssButton
                          size="sm"
                          variant="ghost"
                          [disabled]="busy()"
                          (click)="applyRevision(c, 'original', true)"
                        >
                          Restore original
                        </button>
                      }
                      @for (version of review.history; track version.id) {
                        <div class="studio-version">
                          <span
                            ><strong>{{ version.after.title || 'Scene ' + version.beat }}</strong
                            ><br />
                            {{
                              version.action === 'visual_prompt' || version.action === 'prompt'
                                ? 'Gemini'
                                : 'Lecturer'
                            }}
                            &middot; {{ version.status }} &middot; {{ version.created }} <br />{{
                              version.id.slice(0, 8)
                            }}</span
                          >
                          @if (version.id === review.active) {
                            <strong>Current</strong>
                          } @else if (version.status === 'accepted') {
                            <button
                              ssButton
                              size="sm"
                              variant="ghost"
                              [disabled]="busy()"
                              (click)="applyRevision(c, version.id, true)"
                            >
                              Restore
                            </button>
                          } @else if (
                            version.status === 'draft' && version.parent === review.active
                          ) {
                            <button
                              ssButton
                              size="sm"
                              variant="ghost"
                              [disabled]="busy()"
                              (click)="selectScene(c, version.beat); draft.set(version.id)"
                            >
                              Preview
                            </button>
                          }
                        </div>
                      }
                    }
                    @if (review.exports.draft) {
                      <h3 class="small studio-title">Export</h3>
                      <div class="studio-actions">
                        <a [href]="studioExport(c, 'html', 'draft')">Draft player</a>
                        <a [href]="studioExport(c, 'json', 'draft')">Review report</a>
                        @if (review.exports.reviewed) {
                          <a [href]="studioExport(c, 'html', 'reviewed')">User-reviewed player</a>
                          <a [href]="studioExport(c, 'json', 'reviewed')">User-reviewed report</a>
                        }
                        @if (review.exports.verified) {
                          <a [href]="studioExport(c, 'html', 'verified')"
                            >Evidence-checked player</a
                          >
                          <a [href]="studioExport(c, 'json', 'verified')"
                            >Evidence-checked report</a
                          >
                        }
                      </div>
                      @if (!review.exports.verified) {
                        <p class="note">
                          Evidence-checked export requires source support for every scene and
                          resolved technical checks.
                        </p>
                      }
                    }
                  } @else if (busy()) {
                    <p aria-live="polite">Loading scene review...</p>
                  }
                }
                @case ('verification') {
                  @if (studioError()) {
                    <ss-alert tone="error">{{ studioError() }}</ss-alert>
                  }
                  @if (studio(); as review) {
                    <h3 class="small studio-title">Evidence and review</h3>
                    @if (!review.claims.length) {
                      <p class="note">
                        This chapter has no saved claim evidence. You can still preview it and
                        export a draft.
                      </p>
                    }
                    @for (claim of review.claims; track claim.id) {
                      <details class="studio-claim">
                        <summary>
                          {{ evidenceLabel(claim.evidence) }} &middot;
                          {{ reviewLabel(claim.review) }}
                        </summary>
                        <p>{{ claim.statement || claim.id }}</p>
                        @if (claim.reason) {
                          <p class="note">{{ claim.reason }}</p>
                        }
                        @for (item of claim.sources; track item.ref) {
                          <p class="note">
                            <strong>Source page {{ item.page }}</strong
                            ><br />{{ item.text }}
                          </p>
                        }
                        @if (claim.beats.length) {
                          <p class="note">Used in scenes {{ claim.beats.join(', ') }}</p>
                        }
                        <div class="studio-actions">
                          @if (claim.beats[0] || claim.related_beats?.[0]; as beat) {
                            <button
                              ssButton
                              size="sm"
                              variant="ghost"
                              [disabled]="busy()"
                              (click)="openStudio(c, 'studio', beat, claim.id)"
                            >
                              Open scene in Studio
                            </button>
                          }
                          @if (
                            review.can_prompt &&
                            claim.sources.length &&
                            claim.evidence !== 'SOURCE_SUPPORTED'
                          ) {
                            <button
                              ssButton
                              size="sm"
                              variant="ghost"
                              [disabled]="busy()"
                              (click)="recheckClaim(c, claim.id)"
                            >
                              Recheck cited source
                            </button>
                          }
                          @if (claim.evidence !== 'CONTRADICTED') {
                            <button
                              ssButton
                              size="sm"
                              variant="ghost"
                              [disabled]="busy()"
                              (click)="reviewClaim(c, claim.id, 'APPROVED')"
                            >
                              {{
                                claim.evidence === 'UNVERIFIED' ? 'Accept uncertainty' : 'Approve'
                              }}
                            </button>
                          }
                          <button
                            ssButton
                            size="sm"
                            variant="ghost"
                            [disabled]="busy()"
                            (click)="reviewClaim(c, claim.id, 'REJECTED')"
                          >
                            Reject
                          </button>
                          <button
                            ssButton
                            size="sm"
                            variant="ghost"
                            [disabled]="busy()"
                            (click)="reviewClaim(c, claim.id, 'DEFERRED')"
                          >
                            Review later
                          </button>
                        </div>
                      </details>
                    }
                  } @else if (busy()) {
                    <p aria-live="polite">Loading verification...</p>
                  }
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
  styleUrl: './video-preview.css',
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
    .workspace-tabs {
      display: flex;
      gap: var(--space-6);
      padding: 0 var(--space-6);
      border-bottom: 1px solid var(--color-border);
      flex-shrink: 0;
    }
    .workspace-tabs button {
      padding: 12px 0;
      border: 0;
      border-bottom: 2px solid transparent;
      background: none;
      color: var(--color-text-secondary);
      font: inherit;
      cursor: pointer;
    }
    .workspace-tabs button.active {
      color: var(--color-brand-primary);
      border-color: currentColor;
      font-weight: 600;
    }
    .layout {
      display: grid;
      grid-template-columns: minmax(0, 1fr);
      flex: 1;
      min-height: 0;
    }
    .layout--studio {
      grid-template-columns: 205px minmax(0, 1fr) minmax(355px, 28vw);
    }
    .layout--verification {
      grid-template-columns: var(--sidebar-width) minmax(0, 1fr);
    }
    .layout--verification .inspector__body {
      max-width: 1100px;
      width: 100%;
    }
    .scene-rail h2,
    .scene-editor-title {
      font: 600 14px/1.4 var(--font-sans);
      margin: var(--space-4);
    }
    .visual-fields,
    .scene-finding {
      margin: 0 0 var(--space-4);
      padding: var(--space-3);
      border: 1px solid var(--color-border);
      border-radius: var(--radius-md);
    }
    .visual-fields legend {
      padding: 0 0.35rem;
      font-weight: 600;
    }
    .visual-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      column-gap: var(--space-3);
    }
    .scene-finding p {
      margin-block: var(--space-2);
    }
    .change-list {
      display: grid;
      grid-template-columns: auto 1fr;
      gap: var(--space-2);
      margin-block: var(--space-4);
    }
    .change-list dt {
      font-weight: 600;
    }
    @media (max-width: 1100px) {
      .layout--studio,
      .layout--verification {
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
    .list__head {
      display: flex;
      align-items: center;
      justify-content: space-between;
    }
    .list__head span {
      color: var(--color-text-secondary);
      font-size: 12px;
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
    .bar__heading {
      min-width: 0;
      overflow-wrap: anywhere;
    }
    .bar__chapter {
      margin: 0 0 4px;
      color: var(--color-text-secondary);
      font: 500 12px/1.4 var(--font-sans);
    }
    .bar__title {
      margin: 0;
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
      max-width: min(
        100%,
        calc((100dvh - var(--topbar-height) - 56px - 120px) * ${PLAYER_W / PLAYER_H})
      );
      margin: 0 auto;
      border: 1px solid var(--color-border);
      border-radius: var(--radius-md);
      overflow: hidden;
      background: var(--color-surface);
    }
    .made-by-ai {
      padding: 10px 12px;
      border-radius: var(--radius-md);
      background: var(--color-warning-tint, #fdf3e7);
      margin-bottom: var(--space-4);
    }
    .made-by-ai__title {
      display: flex;
      align-items: center;
      gap: var(--space-2);
      font: 600 14px/1.4 var(--font-sans);
      margin: 0 0 var(--space-1);
    }
    .remarks {
      display: grid;
      gap: var(--space-2);
      margin: var(--space-2) 0 var(--space-4);
      padding-left: 18px;
    }
    .remarks__item {
      font: 400 13px/1.5 var(--font-sans);
    }
    .remarks__item--ok {
      color: var(--color-text-secondary);
    }
    .approve-all {
      width: 100%;
    }
    .approved {
      display: flex;
      align-items: center;
      gap: var(--space-2);
      color: var(--color-success);
      font: 600 13px/1.4 var(--font-sans);
    }
    .quality {
      margin-top: var(--space-6);
      border-top: 1px solid var(--color-border);
      padding-top: var(--space-3);
    }
    .quality > summary {
      display: flex;
      align-items: baseline;
      gap: var(--space-2);
      cursor: pointer;
      list-style-position: outside;
    }
    .quality__title {
      font: 600 14px/1.4 var(--font-sans);
    }
    .quality__count {
      font: 400 12px/1.4 var(--font-sans);
      color: var(--color-text-secondary);
    }
    .quality .checks {
      margin-top: var(--space-3);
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
    .studio-field {
      display: grid;
      gap: var(--space-2);
      margin-block: var(--space-3);
      font-weight: 600;
    }
    .studio-field textarea,
    .studio-field select,
    .studio-field input:not([type='range']) {
      width: 100%;
      padding: var(--space-2);
      color: var(--color-text);
      background: var(--color-surface);
      border: 1px solid var(--color-border);
      border-radius: var(--radius-sm);
      font: inherit;
      font-weight: 400;
    }
    .studio-actions,
    .studio-version {
      display: flex;
      flex-wrap: wrap;
      gap: var(--space-2);
      align-items: center;
      margin-block: var(--space-2);
    }
    .studio-title {
      margin-top: var(--space-4);
    }
    .studio-compare {
      display: grid;
      gap: var(--space-4);
    }
    @media (min-width: 1360px) {
      .studio-compare {
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }
    }
    .studio-claim {
      padding: var(--space-2);
      border-bottom: 1px solid var(--color-border);
    }
    .studio-claim summary {
      cursor: pointer;
      font-weight: 600;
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
  protected readonly workspace = signal<Workspace>('preview');
  protected readonly highlightedClaim = signal('');
  protected readonly visual = signal<VisualEdit>(this.defaultVisual());
  protected readonly selectedRevision = computed(() =>
    this.studio()?.history.find((v) => v.id === this.draft()),
  );
  protected readonly studio = signal<VideoStudio | null>(null);
  protected readonly studioError = signal('');
  protected readonly sceneNumber = signal(1);
  protected readonly sceneText = signal('');
  protected readonly scenePrompt = signal('');
  protected readonly draft = signal<string | null>(null);
  protected readonly state = STATE;
  protected readonly clock = clock;
  protected readonly playerW = PLAYER_W;
  protected readonly playerH = PLAYER_H;

  protected readonly current = computed<VideoChapter | null>(() => {
    const chapters = this.video()?.chapters ?? [];
    return chapters.find((c) => c.number === this.selected()) ?? chapters[0] ?? null;
  });
  protected readonly readyCount = computed(
    () =>
      (this.video()?.chapters ?? []).filter((c) => c.state === 'pass' || c.state === 'review')
        .length,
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
    if (failed)
      return {
        status: 'failed',
        label: `${failed} ${failed === 1 ? 'chapter' : 'chapters'} failed`,
      };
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
    if (this.busy()) return;
    this.studio.set(null);
    this.draft.set(null);
    this.selected.set(number);
    const chapter = this.current();
    if (chapter && this.workspace() !== 'preview') this.openStudio(chapter, this.workspace());
  }

  protected openWorkspace(chapter: VideoChapter, workspace: Workspace): void {
    if (this.busy()) return;
    if (workspace === 'preview') {
      this.workspace.set(workspace);
      this.tab.set('review');
      return;
    }
    this.openStudio(chapter, workspace);
  }

  protected openStudio(chapter: VideoChapter, workspace: Workspace, beat = 1, claim = ''): void {
    if (this.busy()) return;
    this.workspace.set(workspace);
    this.tab.set(workspace === 'studio' ? 'studio' : 'verification');
    this.studio.set(null);
    this.selectScene(chapter, beat);
    this.highlightedClaim.set(claim);
    this.studioError.set('');
    this.busy.set(true);
    this.api.studio(this.id(), chapter.number).subscribe({
      next: (review) => {
        this.studio.set(review);
        this.busy.set(false);
      },
      error: (error: unknown) => this.studioFailed(error),
    });
  }

  protected selectScene(chapter: VideoChapter, scene: number): void {
    this.sceneNumber.set(scene);
    this.highlightedClaim.set('');
    const beat = chapter.script[scene - 1];
    this.visual.set(
      beat?.visual_edit ?? { ...this.defaultVisual(), title: beat?.scene?.title ?? '' },
    );
    this.sceneText.set(chapter.script[scene - 1]?.say ?? '');
    this.scenePrompt.set('');
    this.draft.set(null);
    this.studioError.set('');
  }

  protected studioPlayer(chapter: VideoChapter, revision?: string): string {
    const review = this.studio();
    return this.api.fileUrl(this.id(), chapter.number, 'html', this.video()!.page_token, false, {
      revision: revision ?? (review?.active === 'original' ? undefined : review?.active),
      scene: this.tab() === 'studio' && chapter.script.length ? this.sceneNumber() : undefined,
    });
  }

  protected studioExport(
    chapter: VideoChapter,
    kind: 'html' | 'json',
    policy: VideoExport,
  ): string {
    return this.api.fileUrl(this.id(), chapter.number, kind, this.video()!.page_token, true, {
      export: policy,
    });
  }

  protected evidenceLabel(value: VideoClaim['evidence']): string {
    return (
      {
        SOURCE_SUPPORTED: 'Source supported',
        UNVERIFIED: 'Unverified',
        CONTRADICTED: 'Contradicted',
      }[value] ?? value
    );
  }

  protected reviewLabel(value: VideoReview): string {
    return (
      {
        PENDING: 'Pending review',
        APPROVED: 'Lecturer approved',
        REJECTED: 'Rejected',
        DEFERRED: 'Review later',
      }[value] ?? value
    );
  }

  protected hasRejectedClaim(review: VideoStudio): boolean {
    return review.claims.some(
      (c) => c.beats.includes(this.sceneNumber()) && c.review === 'REJECTED',
    );
  }

  protected checkedNarration(review: VideoStudio): string {
    return review.claims
      .filter(
        (c) =>
          c.beats.includes(this.sceneNumber()) &&
          c.evidence === 'SOURCE_SUPPORTED' &&
          c.review !== 'REJECTED',
      )
      .map((c) => (/[.!?]$/.test(c.statement) ? c.statement : c.statement + '.'))
      .join(' ');
  }

  private defaultVisual(): VisualEdit {
    return {
      title: '',
      figure: '',
      size: 'large',
      placement: 'center',
      animation: 'fade',
      reveal: 0,
      hold: 0,
      equation: '',
      accent: 'task',
    };
  }

  protected editVisual<K extends keyof VisualEdit>(key: K, value: VisualEdit[K]): void {
    this.visual.update((edit) => ({ ...edit, [key]: value }));
  }

  protected setVisualAnimation(animation: VisualEdit['animation']): void {
    this.visual.update((edit) =>
      animation === 'scattering'
        ? { ...edit, animation, figure: '', equation: '' }
        : { ...edit, animation },
    );
  }

  protected findingScene(message: string, chapter: VideoChapter): number | null {
    const match = /^\s*(?:Beat|Scene)\s+(\d+)\b/i.exec(message);
    const beat = match ? Number(match[1]) : 0;
    return beat >= 1 && beat <= chapter.script.length ? beat : null;
  }

  protected claimById(review: VideoStudio, id: string): VideoClaim | undefined {
    return review.claims.find((claim) => claim.id === id);
  }

  protected editProposal(): void {
    const version = this.selectedRevision();
    if (version?.after.visual) this.visual.set(version.after.visual);
    if (version?.after.narration) this.sceneText.set(version.after.narration);
    this.draft.set(null);
  }

  protected rejectRevision(chapter: VideoChapter, revision: string): void {
    if (this.busy()) return;
    this.busy.set(true);
    this.api.reject(this.id(), chapter.number, revision).subscribe({
      next: (state) => {
        this.studio.set(state);
        this.draft.set(null);
        this.busy.set(false);
      },
      error: (error: unknown) => this.studioFailed(error),
    });
  }

  protected recheckClaim(chapter: VideoChapter, claim: string): void {
    if (this.busy()) return;
    this.studioError.set('');
    this.busy.set(true);
    this.api.recheck(this.id(), chapter.number, claim).subscribe({
      next: (state) => {
        this.studio.set(state);
        this.busy.set(false);
      },
      error: (error: unknown) => this.studioFailed(error),
    });
  }

  protected propose(
    chapter: VideoChapter,
    action: VideoRevisionAction,
    text: string,
    visual?: VisualEdit,
  ): void {
    const review = this.studio();
    if (!review || this.busy()) return;
    this.studioError.set('');
    this.busy.set(true);
    this.api
      .propose(this.id(), chapter.number, this.sceneNumber(), action, text, review.active, visual)
      .subscribe({
        next: (result) => {
          this.studio.set(result.studio);
          this.draft.set(result.revision);
          this.busy.set(false);
        },
        error: (error: unknown) => this.studioFailed(error),
      });
  }

  protected applyRevision(chapter: VideoChapter, revision: string, restore: boolean): void {
    const review = this.studio();
    if (!review || this.busy()) return;
    this.studioError.set('');
    this.busy.set(true);
    this.api.apply(this.id(), chapter.number, revision, review.active, restore).subscribe({
      next: (state) => {
        this.studio.set(state);
        this.draft.set(null);
        this.api.get(this.id()).subscribe({
          next: (project) => {
            this.video.set(project);
            const active = this.current();
            if (active) this.selectScene(active, this.sceneNumber());
            this.busy.set(false);
          },
          error: (error: unknown) => this.studioFailed(error),
        });
      },
      error: (error: unknown) => this.studioFailed(error),
    });
  }

  protected toggleSceneLock(chapter: VideoChapter, locked: boolean): void {
    if (this.busy()) return;
    this.studioError.set('');
    this.busy.set(true);
    this.api.lockScene(this.id(), chapter.number, this.sceneNumber(), locked).subscribe({
      next: (review) => {
        this.studio.set(review);
        this.busy.set(false);
      },
      error: (error: unknown) => this.studioFailed(error),
    });
  }

  protected reviewClaim(chapter: VideoChapter, claim: string, status: VideoReview): void {
    if (this.busy()) return;
    this.studioError.set('');
    this.busy.set(true);
    this.api.reviewClaim(this.id(), chapter.number, claim, status).subscribe({
      next: (review) => {
        this.studio.set(review);
        this.busy.set(false);
      },
      error: (error: unknown) => this.studioFailed(error),
    });
  }

  private studioFailed(error: unknown): void {
    this.studioError.set(toApiError(error).message);
    this.busy.set(false);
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

  /** The remarks under "This video is made by AI": what the AI added in its own words or drew, then what the
   *  checks warn about. */
  protected remarks(c: VideoChapter): { text: string; ok: boolean }[] {
    const added = c.ai_texts.map((t) => ({
      text: isAiPicture(t)
        ? `Picture made by AI: ${this.pictureName(t)}`
        : `Part ${t.beat}, in the AI's own words: “${t.text}”`,
      ok: t.approved,
    }));
    const warned = c.checks
      .filter(
        (check) => (check.status === 'warn' || check.status === 'fail') && check.name !== 'ai_text',
      )
      .map((check) => ({ text: `${check.label}: ${check.summary}`, ok: false }));
    return [...added, ...warned].slice(0, 12);
  }

  /** What is left to approve in the whole video, every chapter. */
  protected toApproveAll(): number {
    return (this.video()?.chapters ?? []).reduce(
      (n, ch) => n + ch.ai_texts.filter((t) => !t.approved).length,
      0,
    );
  }

  /** Approves every AI addition of every chapter, one after another. */
  protected approveAll(): void {
    const left = (this.video()?.chapters ?? []).flatMap((ch) =>
      ch.ai_texts.filter((t) => !t.approved).map((t) => ({ chapter: ch.number, id: t.id })),
    );
    const next = (): void => {
      const item = left.shift();
      if (!item) {
        this.busy.set(false);
        return;
      }
      this.api.decide(this.id(), item.chapter, item.id, true).subscribe({
        next: (video) => {
          this.video.set(video);
          next();
        },
        error: (e: unknown) => {
          this.error.set(toApiError(e).message);
          this.busy.set(false);
        },
      });
    };
    this.busy.set(true);
    next();
  }

  protected toApprove(c: VideoChapter): number {
    return c.ai_texts.filter((t) => !t.approved).length;
  }

  protected checks(c: VideoChapter): VideoCheck[] {
    return orderedChecks(c.checks);
  }

  /** "18 of 21 passed" for the closed checks list. */
  protected checkCount(c: VideoChapter): string {
    const ran = c.checks.filter((check) => check.status !== 'skipped');
    return `${ran.filter((check) => check.status === 'pass').length} of ${ran.length} passed`;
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
