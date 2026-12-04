import { inject } from '@angular/core';
import { CanActivateFn, Router, Routes } from '@angular/router';

import { STEPS, StepId, WizardStore } from './wizard.store';

const seo = { seo: { description: 'Start a new SlideShift project.', index: false } };

/** A later step opens only when the steps before it are filled in. */
function stepGuard(step: StepId): CanActivateFn {
  return () => {
    const missing = inject(WizardStore).firstIncomplete();
    if (!missing) return true;
    const order = STEPS.map((s) => s.id);
    if (order.indexOf(step) <= order.indexOf(missing)) return true;
    return inject(Router).createUrlTree(['/projects/new', missing]);
  };
}

export const WIZARD_ROUTES: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'mode' },
  {
    path: 'mode',
    title: 'New project',
    loadComponent: () => import('./steps/mode-step').then((m) => m.ModeStep),
    data: seo,
  },
  {
    path: 'upload',
    title: 'Upload your deck',
    loadComponent: () => import('./steps/upload-step').then((m) => m.UploadStep),
    data: seo,
  },
  {
    path: 'slides',
    title: 'Choose the slides',
    canActivate: [stepGuard('slides')],
    loadComponent: () => import('./steps/slides-step').then((m) => m.SlidesStep),
    data: seo,
  },
  {
    path: 'look',
    title: 'Video setup',
    canMatch: [() => inject(WizardStore).mode() === 'video'],
    canActivate: [stepGuard('look')],
    loadComponent: () => import('./steps/video-setup-step').then((m) => m.VideoSetupStep),
    data: seo,
  },
  {
    path: 'look',
    title: 'Choose the look',
    canActivate: [stepGuard('look')],
    loadComponent: () => import('./steps/look-step').then((m) => m.LookStep),
    data: seo,
  },
  {
    path: 'ai',
    title: 'What may the AI do?',
    canActivate: [stepGuard('ai')],
    loadComponent: () => import('./steps/ai-step').then((m) => m.AiStep),
    data: seo,
  },
  {
    path: 'review',
    title: 'Review and start',
    canActivate: [stepGuard('review')],
    loadComponent: () => import('./steps/review-step').then((m) => m.ReviewStep),
    data: seo,
  },
];
