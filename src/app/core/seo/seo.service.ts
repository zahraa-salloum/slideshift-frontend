import { DOCUMENT } from '@angular/common';
import { Injectable, inject } from '@angular/core';
import { Meta } from '@angular/platform-browser';
import { ActivatedRouteSnapshot, NavigationEnd, Router } from '@angular/router';
import { filter } from 'rxjs';

import { environment } from '../../../environments/environment';

export interface SeoData {
  description: string;
  /** Public pages are indexed. Everything behind log in is `noindex`. */
  index?: boolean;
}

const SITE_NAME = 'SlideShift';
const DEFAULT_DESCRIPTION =
  'SlideShift turns old lecture slides into clean slides and interactive lectures that work on phones. You approve every change.';

/**
 * Keeps <meta name="description">, robots, canonical and Open Graph tags in sync with the
 * route. Each route sets `data: { seo: { description, index } }`; the page title comes from
 * the route `title` through PageTitleStrategy. Runs on the server too, so prerendered pages
 * ship with the right tags.
 */
@Injectable({ providedIn: 'root' })
export class SeoService {
  private readonly meta = inject(Meta);
  private readonly document = inject(DOCUMENT);
  private readonly router = inject(Router);

  init(): void {
    this.router.events
      .pipe(filter((e): e is NavigationEnd => e instanceof NavigationEnd))
      .subscribe(() => this.update(this.router.routerState.snapshot.root));
  }

  private update(root: ActivatedRouteSnapshot): void {
    let route = root;
    while (route.firstChild) route = route.firstChild;
    const seo = (route.data['seo'] as SeoData | undefined) ?? { description: DEFAULT_DESCRIPTION };
    const path = this.router.url.split(/[?#]/)[0];
    const url = `${environment.siteUrl}${path === '/' ? '' : path}`;
    const title = this.document.title || SITE_NAME;
    const robots = seo.index ? 'index, follow' : 'noindex, nofollow';

    this.meta.updateTag({ name: 'description', content: seo.description });
    this.meta.updateTag({ name: 'robots', content: robots });
    this.meta.updateTag({ property: 'og:site_name', content: SITE_NAME });
    this.meta.updateTag({ property: 'og:type', content: 'website' });
    this.meta.updateTag({ property: 'og:title', content: title });
    this.meta.updateTag({ property: 'og:description', content: seo.description });
    this.meta.updateTag({ property: 'og:url', content: url });
    this.meta.updateTag({ name: 'twitter:card', content: 'summary' });
    this.setCanonical(url);
  }

  private setCanonical(url: string): void {
    let link = this.document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!link) {
      link = this.document.createElement('link');
      link.setAttribute('rel', 'canonical');
      this.document.head.appendChild(link);
    }
    link.setAttribute('href', url);
  }
}
