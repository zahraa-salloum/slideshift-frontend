import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';

import { Button } from '../../shared/ui/button/button';
import { EmptyState } from '../../shared/ui/empty-state/empty-state';
import { Icon } from '../../shared/ui/icon/icon';
import { GUIDES, findGuide } from './help-content';

/** One help guide, with the other guides of its kind after it. */
@Component({
  selector: 'ss-help-article',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, Button, EmptyState, Icon],
  template: `
    <nav class="crumbs" aria-label="Breadcrumb">
      <a routerLink="/help">Help and guide</a>
      <span aria-hidden="true">/</span>
      <span aria-current="page">{{ guide()?.title ?? 'Not found' }}</span>
    </nav>

    @if (guide(); as g) {
      <article>
        <header class="head">
          <span class="icon" aria-hidden="true"><ss-icon [name]="g.icon" [size]="24" /></span>
          <div>
            <h1 class="text-h1">{{ g.title }}</h1>
            <p class="muted">{{ g.summary }} · {{ g.minutes }} min read</p>
          </div>
        </header>
        @for (section of g.sections; track section.heading) {
          <section>
            <h2>{{ section.heading }}</h2>
            @for (paragraph of section.paragraphs; track $index) {
              <p>{{ paragraph }}</p>
            }
            @if (section.steps?.length) {
              <ol>
                @for (step of section.steps; track $index) {
                  <li>{{ step }}</li>
                }
              </ol>
            }
          </section>
        }
        @if (g.action; as action) {
          <a
            ssButton
            variant="primary"
            [routerLink]="action.link"
            [queryParams]="action.mode ? { mode: action.mode } : null"
            >{{ action.label }}</a
          >
        }
      </article>

      <aside aria-labelledby="more">
        <h2 id="more">More guides</h2>
        <ul role="list">
          @for (other of others(); track other.slug) {
            <li>
              <a [routerLink]="['/help', other.slug]">{{ other.title }}</a>
            </li>
          }
        </ul>
      </aside>
    } @else {
      <ss-empty-state icon="help" title="Guide not found" text="This guide does not exist.">
        <a ssButton routerLink="/help">All guides</a>
      </ss-empty-state>
    }
  `,
  styles: `
    :host {
      display: grid;
      gap: var(--space-6);
      max-width: 760px;
    }
    .crumbs {
      display: flex;
      gap: var(--space-2);
      /* room under the sticky breadcrumb, so the article scrolls under a gap */
      padding-bottom: var(--space-4);
      font: 400 12px/1.4 var(--font-sans);
      color: var(--color-text-secondary);
    }
    .crumbs a {
      font-weight: 600;
    }
    .head {
      display: flex;
      align-items: flex-start;
      gap: var(--space-4);
      margin-bottom: var(--space-6);
    }
    .icon {
      display: grid;
      place-items: center;
      width: 48px;
      height: 48px;
      border-radius: var(--radius-md);
      background: var(--color-info-tint);
      color: var(--color-brand-primary);
      flex-shrink: 0;
    }
    .muted {
      margin-top: var(--space-1);
      color: var(--color-text-secondary);
    }
    section {
      margin-bottom: var(--space-6);
    }
    h2 {
      margin-bottom: var(--space-2);
      font: 600 16px/1.4 var(--font-sans);
    }
    p,
    li {
      line-height: 1.6;
    }
    p + p {
      margin-top: var(--space-2);
    }
    ol {
      display: grid;
      gap: var(--space-2);
      padding-left: var(--space-6);
    }
    aside {
      padding-top: var(--space-6);
      border-top: 1px solid var(--color-border);
    }
    aside ul {
      display: grid;
      gap: var(--space-2);
      margin: 0;
    }
  `,
})
export class HelpArticle {
  /** From the route (withComponentInputBinding). */
  readonly slug = input<string>();
  protected readonly guide = computed(() => findGuide(this.slug()));
  protected readonly others = computed(() => {
    const current = this.guide();
    return GUIDES.filter((g) => g.slug !== current?.slug && g.kind === current?.kind);
  });
}
