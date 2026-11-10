import { Routes } from '@angular/router';

import { authGuard, guestGuard } from './core/auth/auth.guards';
import { SeoData } from './core/seo/seo.service';
import { WizardStore } from './features/new-project/wizard.store';

const PUBLIC_DESCRIPTION =
  'SlideShift turns old lecture slides into clean slides and interactive lectures that work on phones. You approve every change before it is shared.';

const seo = (description: string, index = false): { seo: SeoData } => ({
  seo: { description, index },
});
const appPage = seo('Your SlideShift workspace.');

/** Screens designed in Figma that come in a later build round. */
const soon = (path: string, title: string, summary: string, icon: string) => ({
  path,
  title,
  loadComponent: () =>
    import('./features/placeholder/placeholder-page').then((m) => m.PlaceholderPage),
  data: { ...appPage, heading: title, summary, icon },
});

export const routes: Routes = [
  // Full screen flows without the sidebar, as in the Figma design.
  {
    path: 'projects/new',
    canActivate: [authGuard],
    providers: [WizardStore],
    loadComponent: () => import('./features/new-project/wizard-layout').then((m) => m.WizardLayout),
    loadChildren: () => import('./features/new-project/wizard.routes').then((m) => m.WIZARD_ROUTES),
  },
  {
    path: 'projects/:id',
    pathMatch: 'full',
    title: 'Editor',
    canActivate: [authGuard],
    loadComponent: () => import('./features/editor/editor-page').then((m) => m.EditorPage),
    data: appPage,
  },
  {
    path: 'projects/:id/progress',
    title: 'Building',
    canActivate: [authGuard],
    loadComponent: () => import('./features/run-progress/run-progress').then((m) => m.RunProgress),
    data: appPage,
  },
  // The app shell comes first: its children include '' (Home). Listed after the auth
  // layout, the empty path would match the auth layout with an empty outlet.
  {
    path: '',
    canActivate: [authGuard],
    loadComponent: () => import('./layout/app-shell/app-shell').then((m) => m.AppShell),
    children: [
      {
        path: '',
        pathMatch: 'full',
        title: 'Home',
        loadComponent: () => import('./features/home/home').then((m) => m.Home),
        data: appPage,
      },
      {
        path: 'projects',
        title: 'My projects',
        loadComponent: () =>
          import('./features/projects/projects-page').then((m) => m.ProjectsPage),
        data: appPage,
      },
      {
        path: 'courses',
        title: 'Courses',
        loadComponent: () =>
          import('./features/courses/course-list/course-list').then((m) => m.CourseList),
        data: appPage,
      },
      soon(
        'courses/:id/defaults',
        'Course defaults',
        'Colours, look and AI options for new projects.',
        'customize',
      ),
      {
        path: 'courses/:id',
        title: 'Course',
        loadComponent: () =>
          import('./features/courses/course-detail/course-detail').then((m) => m.CourseDetail),
        data: appPage,
      },
      {
        path: 'search',
        title: 'Search',
        loadComponent: () => import('./features/search/search-page').then((m) => m.SearchPage),
        data: appPage,
      },
      soon('templates/slides', 'Slide templates', 'Built in looks for clean slides.', 'template'),
      soon(
        'templates/lessons',
        'Lesson templates',
        'Built in templates for interactive lectures.',
        'customize',
      ),
      soon('usage', 'Usage and plan', 'What you spent this month and your limit.', 'bar-chart'),
      soon('help', 'Help and guide', 'How SlideShift works.', 'help'),
      soon('profile', 'Profile and settings', 'Name, password and appearance.', 'user'),
    ],
  },
  {
    path: '',
    loadComponent: () => import('./layout/auth-layout/auth-layout').then((m) => m.AuthLayout),
    children: [
      {
        path: 'login',
        title: 'Log in',
        canActivate: [guestGuard],
        loadComponent: () => import('./features/auth/login/login').then((m) => m.Login),
        data: seo(PUBLIC_DESCRIPTION, true),
      },
      {
        path: 'signup',
        title: 'Create your account',
        canActivate: [guestGuard],
        loadComponent: () => import('./features/auth/signup/signup').then((m) => m.Signup),
        data: seo(
          'Create a SlideShift account and turn your old lecture slides into material students can use.',
          true,
        ),
      },
      {
        path: 'forgot-password',
        title: 'Reset your password',
        loadComponent: () =>
          import('./features/auth/forgot-password/forgot-password').then((m) => m.ForgotPassword),
        data: seo('Get a link to set a new SlideShift password.'),
      },
      {
        path: 'reset-password',
        title: 'Set a new password',
        loadComponent: () =>
          import('./features/auth/reset-password/reset-password').then((m) => m.ResetPassword),
        data: seo('Choose a new SlideShift password.'),
      },
    ],
  },
  {
    path: '**',
    title: 'Page not found',
    loadComponent: () => import('./features/not-found/not-found-page').then((m) => m.NotFoundPage),
    data: seo('This page does not exist.'),
  },
];
