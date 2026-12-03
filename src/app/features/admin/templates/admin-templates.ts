import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  Injector,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { catchError, map, of } from 'rxjs';

import { TemplatesApi } from '../../../core/data/templates.api';
import { toApiError } from '../../../core/http/api-error';
import { AdminTemplate } from '../../../core/models/template.model';
import { Alert } from '../../../shared/ui/alert/alert';
import { Button } from '../../../shared/ui/button/button';
import { Icon } from '../../../shared/ui/icon/icon';
import { rememberSpot, restoreSpot } from '../../../shared/utils/list-spot';

/** "Built in", "Published", "Published · changes not published", "Draft". */
export function statusOf(t: AdminTemplate): { label: string; tone: 'ok' | 'draft' | 'info' } {
  if (t.built_in) return { label: 'Built in', tone: 'info' };
  if (t.published && t.changed_since_publish)
    return { label: 'Published · changes not published', tone: 'draft' };
  if (t.published) return { label: 'Published', tone: 'ok' };
  return { label: 'Draft', tone: 'draft' };
}

/** Admin · Templates: every slide and lesson template, built in and made here. */
@Component({
  selector: 'ss-admin-templates',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, Alert, Button, Icon],
  template: `
    <div class="head">
      <p class="intro">
        A template is a layer of CSS over the built in layouts. Lecturers see it once it is checked
        and published. The rules are in the editor.
      </p>
      <a ssButton variant="primary" routerLink="new">
        <ss-icon name="plus" [size]="20" /> New template
      </a>
    </div>
    @if (failed(); as message) {
      <ss-alert tone="error">{{ message }}</ss-alert>
    } @else {
      @for (group of groups(); track group.kind) {
        <section class="ss-card ss-card--flush" [attr.aria-labelledby]="'kind-' + group.kind">
          <div class="ss-card__head">
            <h2 class="text-h2" [id]="'kind-' + group.kind">{{ group.title }}</h2>
          </div>
          <ul class="rows" role="list">
            @for (t of group.items; track t.id) {
              <li class="row" [attr.data-spot]="t.id">
                <div class="row__text">
                  <a class="row__name" [routerLink]="t.id" (click)="remember(t.id, $event)">{{
                    t.name
                  }}</a>
                  <span class="row__key">{{ t.key }}</span>
                  <p class="row__description">{{ t.description || 'No description yet.' }}</p>
                </div>
                <span class="tag" [class]="'tag tag--' + status(t).tone">{{
                  status(t).label
                }}</span>
                <span class="row__used">
                  {{ t.default_in.length ? 'Default in ' + t.default_in.length : 'Not a default' }}
                </span>
                <a ssButton size="sm" [routerLink]="t.id" (click)="remember(t.id, $event)">{{
                  t.built_in ? 'View' : 'Edit'
                }}</a>
              </li>
            }
          </ul>
        </section>
      }
    }
  `,
  styles: `
    :host {
      display: grid;
      gap: var(--space-6);
    }
    .head {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: var(--space-4);
    }
    .intro {
      color: var(--color-text-secondary);
    }
    .rows {
      margin: 0;
      padding: 0;
      list-style: none;
    }
    .row {
      display: grid;
      grid-template-columns: 1fr auto 110px auto;
      align-items: center;
      gap: var(--space-4);
      padding: var(--space-3) var(--space-6);
      border-top: 1px solid var(--color-border);
    }
    .row__name {
      font-weight: 600;
      color: var(--color-brand-black);
      text-decoration: none;
    }
    .row__name:hover {
      text-decoration: underline;
    }
    .row__key {
      margin-left: var(--space-2);
      font: 400 12px/1.4 var(--font-mono, monospace);
      color: var(--color-text-secondary);
    }
    .row__description,
    .row__used {
      font: 400 12px/1.4 var(--font-sans);
      color: var(--color-text-secondary);
    }
    .tag {
      padding: 2px var(--space-2);
      border-radius: var(--radius-sm);
      font: 600 12px/1.4 var(--font-sans);
      white-space: nowrap;
    }
    .tag--ok {
      background: var(--color-success-tint);
      color: var(--color-success);
    }
    .tag--draft {
      background: var(--color-warning-tint);
      color: var(--color-warning);
    }
    .tag--info {
      background: var(--color-info-tint);
      color: var(--color-brand-primary);
    }
  `,
})
export class AdminTemplates {
  private readonly api = inject(TemplatesApi);
  private readonly router = inject(Router);
  private readonly injector = inject(Injector);
  protected readonly status = statusOf;
  private readonly list = toSignal(
    this.api.adminList().pipe(
      map((l): AdminTemplate[] | { error: string } => l),
      catchError((e: unknown) => of({ error: toApiError(e).message })),
    ),
  );
  /** The server's own words: it says when the database still needs its migration. */
  protected readonly failed = computed(() => {
    const list = this.list();
    return list && !Array.isArray(list) ? list.error : null;
  });
  protected readonly groups = computed(() => {
    const list = this.list();
    const all = Array.isArray(list) ? list : [];
    return [
      { kind: 'slides', title: 'Slide templates', items: all.filter((t) => t.kind === 'slides') },
      { kind: 'lesson', title: 'Lesson templates', items: all.filter((t) => t.kind === 'lesson') },
    ];
  });

  constructor() {
    // Back from a template: it stands where it stood (row 325).
    effect(() => {
      if (Array.isArray(this.list())) restoreSpot('admin-templates', this.injector);
    });
  }

  protected remember(id: string, event: Event): void {
    rememberSpot('admin-templates', this.router.url, id, event);
  }
}
