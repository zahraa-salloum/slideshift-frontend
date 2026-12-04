import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { CdkMenu, CdkMenuItem, CdkMenuTrigger } from '@angular/cdk/menu';

import { API_BASE_URL } from '../../../core/http/api.config';
import { MODE_LABEL, Project, projectLink } from '../../../core/models/project.model';
import { timeAgo } from '../../utils/format';
import { Icon } from '../icon/icon';
import { IconButton } from '../icon-button/icon-button';
import { BadgeStatus, StatusBadge } from '../status-badge/status-badge';

const BADGE: Record<Project['status'], BadgeStatus> = {
  ready: 'passed',
  needs_review: 'needs_review',
  processing: 'processing',
  failed: 'failed',
};

/** Figma "Project card": thumbnail, title, course and mode, last edit, status, actions. */
@Component({
  selector: 'ss-project-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, CdkMenu, CdkMenuItem, CdkMenuTrigger, Icon, IconButton, StatusBadge],
  template: `
    <article class="card" [class.card--row]="layout() === 'list'">
      <div class="thumb" [class.thumb--picture]="picture()" aria-hidden="true">
        @if (picture(); as src) {
          <img [src]="src" alt="" loading="lazy" decoding="async" (error)="broken.set(true)" />
        } @else {
          <ss-icon name="template" [size]="24" />
        }
      </div>
      <div class="body">
        <h3 class="title">
          <a class="stretched" [routerLink]="link()">{{ project().title }}</a>
        </h3>
        <p class="meta">{{ project().course.code }} · {{ mode() }}</p>
        <p class="meta">{{ edited() }}</p>
        <div class="footer">
          <ss-status-badge [status]="badge()" [label]="badgeLabel()" />
          <button
            ssIconButton
            class="more"
            icon="more"
            [label]="'Actions for ' + project().title"
            [cdkMenuTriggerFor]="actions"
          ></button>
        </div>
      </div>
    </article>

    <ng-template #actions>
      <div class="menu" cdkMenu>
        @if (project().status !== 'processing') {
          <!-- Opens the wizard with the same choices. A failed project gets the new run; any other
               becomes a new project, so its result and edits stay. -->
          <a
            class="menu__item menu__item--compact"
            cdkMenuItem
            routerLink="/projects/new/mode"
            [queryParams]="
              project().status === 'failed'
                ? { again: project().id }
                : { again: project().id, copy: 1 }
            "
          >
            <span class="menu__label">Generate again</span>
          </a>
        }
        <button
          type="button"
          class="menu__item menu__item--compact"
          cdkMenuItem
          (cdkMenuItemTriggered)="rename.emit(project())"
        >
          <span class="menu__label">Rename</span>
        </button>
        <button
          type="button"
          class="menu__item menu__item--compact menu__item--danger"
          cdkMenuItem
          (cdkMenuItemTriggered)="remove.emit(project())"
        >
          <span class="menu__label">Delete project</span>
        </button>
      </div>
    </ng-template>
  `,
  styles: `
    .card {
      position: relative;
      display: flex;
      flex-direction: column;
      height: 100%;
      border: 1px solid var(--color-border);
      border-radius: var(--radius-lg);
      background: var(--color-surface);
      overflow: hidden;
      transition: border-color var(--motion-fast);
    }
    .card:hover {
      border-color: var(--color-brand-secondary);
    }
    .card:has(:focus-visible) {
      outline: 2px solid var(--color-focus-ring);
      outline-offset: 2px;
    }
    /* The shape of a slide, so the whole first slide shows at any card width. The picture
       fills the box and nothing spills over the title (on a phone it did, by about 45px). */
    .thumb {
      position: relative;
      display: grid;
      place-items: center;
      aspect-ratio: 16 / 9;
      overflow: hidden;
      background: var(--color-info-tint);
      color: var(--color-brand-secondary);
    }
    .thumb--picture {
      background: var(--color-page-background);
      border-bottom: 1px solid var(--color-border);
    }
    .thumb img {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      object-fit: cover;
      object-position: top center;
    }
    .body {
      display: flex;
      flex-direction: column;
      gap: var(--space-1);
      padding: var(--space-6) var(--space-4) var(--space-4);
      flex: 1;
    }
    .title {
      font: 600 14px/1.4 var(--font-sans);
      margin-bottom: var(--space-1);
    }
    .stretched {
      color: inherit;
      font-weight: 600;
    }
    .stretched:focus-visible {
      outline: none;
    }
    .stretched::after {
      content: '';
      position: absolute;
      inset: 0;
    }
    .meta {
      font: 400 12px/1.4 var(--font-sans);
      color: var(--color-text-secondary);
    }
    .footer {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-top: auto;
      padding-top: var(--space-4);
    }
    .more {
      position: relative;
      z-index: 1;
    }
    .card--row {
      flex-direction: row;
      align-items: center;
    }
    .card--row .thumb {
      width: 96px;
      height: 72px;
      margin: var(--space-3);
      border-radius: var(--radius-md);
      flex-shrink: 0;
    }
    .card--row .body {
      flex-direction: row;
      flex-wrap: wrap;
      align-items: center;
      column-gap: var(--space-6);
      padding: var(--space-3) var(--space-4) var(--space-3) 0;
    }
    .card--row .title {
      flex: 1 1 220px;
      margin: 0;
    }
    .card--row .footer {
      padding: 0;
      margin-left: auto;
      gap: var(--space-4);
    }
  `,
})
export class ProjectCard {
  readonly project = input.required<Project>();
  readonly layout = input<'grid' | 'list'>('grid');
  readonly rename = output<Project>();
  readonly remove = output<Project>();

  private readonly base = inject(API_BASE_URL);
  /** The picture failed to load (no finished run, or no slide with a picture): the icon shows. */
  protected readonly broken = signal(false);
  /** The first slide or lecture screen. `v` changes after every edit, so a new picture loads. */
  protected readonly picture = computed(() => {
    const p = this.project();
    if (!p.preview_token || this.broken()) return null;
    const token = encodeURIComponent(p.preview_token);
    const version = encodeURIComponent(p.updated_at);
    return `${this.base}/projects/${encodeURIComponent(p.id)}/preview?token=${token}&v=${version}`;
  });

  protected readonly mode = computed(() => MODE_LABEL[this.project().mode]);
  protected readonly badge = computed(() => BADGE[this.project().status]);
  protected readonly badgeLabel = computed(() => {
    const p = this.project();
    if (p.status !== 'failed' || p.failed_count === 0) return undefined;
    return `${p.failed_count} ${p.failed_count === 1 ? 'slide' : 'slides'} failed`;
  });
  /** A project still being made opens its progress page, not the editor (row 212). */
  protected readonly link = computed(() =>
    this.project().status === 'processing'
      ? ['/projects', this.project().id, 'progress']
      : projectLink(this.project()),
  );
  protected readonly edited = computed(() => {
    const p = this.project();
    return p.status === 'processing'
      ? `Started ${timeAgo(p.created_at)}`
      : `Edited ${timeAgo(p.updated_at)}`;
  });
}
