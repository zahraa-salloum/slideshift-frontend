import { Routes } from '@angular/router';

import { adminGuard, authGuard, guestGuard } from './core/auth/auth.guards';
import { SeoData } from './core/seo/seo.service';
import { AdminContext } from './features/admin/admin-context';
import { findGuide } from './features/help/help-content';
import { WizardStore } from './features/new-project/wizard.store';

const PUBLIC_DESCRIPTION =
  'SlideShift turns old lecture slides into clean slides and interactive lectures that work on phones. You approve every change before it is shared.';

const seo = (description: string, index = false): { seo: SeoData } => ({
  seo: { description, index },
});
const appPage = seo('Your SlideShift workspace.');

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
    path: 'templates/slides/:id',
    title: 'Slide template',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/templates/template-preview').then((m) => m.TemplatePreview),
    data: { ...appPage, kind: 'slides' },
  },
  {
    path: 'templates/lessons/:id',
    title: 'Lesson template',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/templates/template-preview').then((m) => m.TemplatePreview),
    data: { ...appPage, kind: 'lesson' },
  },
  {
    path: 'projects/:id/video',
    title: 'Videos',
    canActivate: [authGuard],
    loadComponent: () => import('./features/video/video-page').then((m) => m.VideoPage),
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
      {
        path: 'courses/:id/defaults',
        title: 'Course defaults',
        loadComponent: () =>
          import('./features/courses/course-defaults/course-defaults').then(
            (m) => m.CourseDefaultsPage,
          ),
        data: appPage,
      },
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
      {
        path: 'templates/slides',
        title: 'Slide templates',
        loadComponent: () =>
          import('./features/templates/templates-page').then((m) => m.TemplatesPage),
        data: { ...appPage, kind: 'slides' },
      },
      {
        path: 'templates/lessons',
        title: 'Lesson templates',
        loadComponent: () =>
          import('./features/templates/templates-page').then((m) => m.TemplatesPage),
        data: { ...appPage, kind: 'lesson' },
      },
      {
        // The templates marked with the heart, from the profile menu (row 230).
        path: 'templates/favorites',
        title: 'Favourite templates',
        loadComponent: () =>
          import('./features/templates/templates-page').then((m) => m.TemplatesPage),
        data: { ...appPage, kind: 'favorites' },
      },
      {
        path: 'usage',
        title: 'Usage and plan',
        loadComponent: () => import('./features/usage/usage-page').then((m) => m.UsagePage),
        data: appPage,
      },
      {
        path: 'help',
        title: 'Help and guide',
        loadComponent: () => import('./features/help/help-page').then((m) => m.HelpPage),
        data: appPage,
      },
      {
        path: 'help/:slug',
        title: (route) => findGuide(route.paramMap.get('slug'))?.title ?? 'Help and guide',
        loadComponent: () => import('./features/help/help-article').then((m) => m.HelpArticle),
        data: appPage,
      },
      {
        path: 'profile',
        title: 'Profile and settings',
        loadComponent: () => import('./features/profile/profile-page').then((m) => m.ProfilePage),
        data: appPage,
      },
      {
        path: 'admin',
        canActivate: [adminGuard],
        providers: [AdminContext],
        loadComponent: () => import('./features/admin/admin-layout').then((m) => m.AdminLayout),
        children: [
          { path: '', pathMatch: 'full', redirectTo: 'costs' },
          {
            path: 'costs',
            title: 'Admin costs',
            loadComponent: () => import('./features/admin/admin-costs').then((m) => m.AdminCosts),
            data: {
              ...appPage,
              description: 'Costs, errors and runs for everyone using SlideShift.',
            },
          },
          {
            path: 'errors',
            title: 'Admin errors',
            loadComponent: () => import('./features/admin/admin-errors').then((m) => m.AdminErrors),
            data: {
              ...appPage,
              description: 'Every failure is counted by kind, so we know what to fix first.',
            },
          },
          {
            path: 'runs',
            title: 'Admin runs',
            loadComponent: () => import('./features/admin/admin-runs').then((m) => m.AdminRuns),
            data: {
              ...appPage,
              description:
                'Every run with its result, cost and time. Open one to see its attempts and checks.',
            },
          },
          {
            path: 'runs/:id',
            title: 'Run details',
            loadComponent: () =>
              import('./features/admin/admin-run-detail').then((m) => m.AdminRunDetail),
            data: { ...appPage, bare: true },
          },
          {
            path: 'users',
            title: 'Admin users',
            loadComponent: () => import('./features/admin/admin-users').then((m) => m.AdminUsers),
            data: {
              ...appPage,
              description:
                "Change each lecturer's model or monthly limit. Everyone else uses the defaults in Models.",
            },
          },
          {
            path: 'templates',
            title: 'Admin templates',
            loadComponent: () =>
              import('./features/admin/templates/admin-templates').then((m) => m.AdminTemplates),
            data: {
              ...appPage,
              monthly: false,
              description:
                'Slide and lesson templates: make one, check it, and publish it to every lecturer.',
            },
          },
          {
            path: 'templates/:id',
            title: 'Template editor',
            loadComponent: () =>
              import('./features/admin/templates/admin-template-editor').then(
                (m) => m.AdminTemplateEditor,
              ),
            data: { ...appPage, bare: true },
          },
          {
            path: 'models',
            title: 'Admin models',
            loadComponent: () => import('./features/admin/admin-models').then((m) => m.AdminModels),
            data: {
              ...appPage,
              monthly: false,
              description: 'Which model everyone uses, and the monthly limit per lecturer.',
            },
          },
        ],
      },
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
