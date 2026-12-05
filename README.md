# SlideShift frontend

The web app for SlideShift, built from the Figma design (file `jD4CyCuAAI0oDQA3Ooa2mX`). Angular 21 with standalone components, signals, zoneless change detection, server side rendering and the Angular CDK.

Course 503N / 798S Agentic Systems, Fall 2026. Zahraa Salloum and Razan Al Moughrabi.

## Links

* Live app on Azure: https://slideshift-review-1d199d19.austriaeast.cloudapp.azure.com/ (sign in with the lecturer account the team gives you, public sign up is closed)
  * The live app needs a real Gemini API key on the server to generate: `GEMINI_API_KEY` in the server `.env`, with `SLIDESHIFT_PIPELINE_PROVIDER=gemini` and `SLIDESHIFT_PIPELINE_MODEL=models/gemini-3.5-flash-lite`. Without it the server uses the offline mock model, which only checks the setup.
* Backend: https://github.com/zahraa-salloum/slideshift-backend
* Frontend (this repository): https://github.com/zahraa-salloum/slideshift-frontend
* Technical report: [`SlideShift_Technical_Report.docx`](SlideShift_Technical_Report.docx) in this repository
* SlideShift lab (where the pipeline was built and its settings measured): https://github.com/zahraa-salloum/slideshift-lab
* Figma design: https://www.figma.com/design/jD4CyCuAAI0oDQA3Ooa2mX/SlideShift?node-id=1-2&t=bo8apRD9RkFA6NqV-1

## Run it

Start the backend and its run worker first (see `slideshift-backend/README.md`). The API listens on port 8000.

```bash
npm ci
```

```bash
npm start
```

Open http://localhost:4200. The dev server forwards `/api` to the backend (`proxy.conf.json`), so the browser only ever talks to one origin.

Production build and server:

```bash
npm run build
```

```bash
npm run serve:ssr
```

## Check it

```bash
npm run lint
```

```bash
npm run test:ci
```

```bash
npm run format:check
```

## Layout

```
src/
  styles/tokens.css    design tokens from Figma (light and dark), the only place colours live
  styles/base.css      element defaults and the few shared utilities (menus, selects, grids)
  server.ts            Express server for SSR, security headers and the per request CSP nonce
  app/
    core/              app wide singletons
      auth/            AuthService, interceptor, guards, safe return URLs
      http/            API base path, error interceptor, ApiError
      data/            thin API clients and the WorkspaceStore (courses, usage, course switcher)
      models/          TypeScript types that mirror the API schemas
      seo/             page titles, meta description, robots, canonical, Open Graph
      theme/           Light, Dark, Match my system
    layout/            auth layout (split screen) and app shell (sidebar, top bar)
    shared/
      ui/              one component per Figma component (button, input, badge, cards, dialogs...)
      forms/           validators and error messages
      utils/           pure formatting helpers
    features/          one folder per screen, lazy loaded
      new-project/     the six step wizard: WizardStore holds the choices, one route per step
      run-progress/    the processing page, polls the run until it ends
      editor/          the slides and lecture editor: page, inspector panel, proposed change, preview
```

Conventions: every component is standalone and `OnPush`, inputs and outputs use the signal APIs, templates use the built in control flow, and every colour, space and radius comes from `tokens.css`. Component selectors start with `ss`. Buttons are attribute components on native elements (`<button ssButton>`), so keyboard and screen reader behaviour stays native.

## Design system

`tokens.css` is copied from the design folder with three changes: fonts are self hosted through Fontsource instead of Google Fonts (no third party request, works under a strict CSP), the body rule moved to `base.css`, and a few app tokens were added (overlay, focus ring, surface, skeleton, logo colours). Lecturer content (course colour swatches, later the slide previews) sits inside `.lecturer-content` and keeps its own colours in both themes.

## Security

* The access token lives in memory only, never in localStorage. The session itself is an HttpOnly refresh cookie the app can not read. A reload restores the session with one refresh call.
* One interceptor adds the bearer token and the CSRF header to API calls only, refreshes once on a 401 (parallel calls share one refresh) and signs out if that fails.
* Return URLs after log in are checked, so the log in page can not be used as an open redirect.
* The reset token is read from the URL fragment and removed from the address bar straight away.
* The Express server sends a strict Content Security Policy with a fresh nonce on every page (`script-src 'nonce-…' 'strict-dynamic'`), plus nosniff, no framing, no referrer, a permissions policy and HSTS in production. Allowed hosts are fixed in `angular.json` to stop host header attacks during SSR.
* Angular escapes everything bound in templates. Nothing uses `innerHTML`. The only sanitizer bypass is in `ss-page-frame`, for same origin API page URLs built by `EditorApi.pageUrl` from a fixed list of page names, and those pages load with `sandbox="allow-scripts"` only.
* Every API error reaches the screen as a readable message. Server errors never show internals.

## SEO and accessibility

* Public pages (log in, sign up, forgot password) are prerendered at build time with a unique title, description, canonical link and Open Graph tags, and are indexable.
* Pages behind log in render in the browser and are `noindex`. `robots.txt` and `sitemap.xml` only list public pages.
* Unknown URLs are rendered on the server with a real 404 status.
* Semantic landmarks, a skip link, one `h1` per page, labelled fields with linked hints and errors, visible keyboard focus, status shown with an icon and a word (never colour alone), reduced motion respected, and native controls wherever possible.

## Built so far

Log in, sign up, forgot password, set a new password, the app shell with course switcher, theme toggle and account menu, Home (with empty state), My projects (status tabs, mode and sort filters, grid and list, paging, rename, delete), Courses, the new course dialog, a course page and search results.

The new project wizard: mode, upload (drag and drop, progress, permission to send the deck), slide selection with the reader's warnings, look (colours from the slides, the course, a palette or custom, checked for readability before Continue), AI options for Slides and for Interactive lectures, review with the expected cost, then the processing page with live progress per slide and a way to stop the run. The wizard survives a reload (sessionStorage) and a step opens only when the steps before it are complete.

The editor, for Slides and Interactive lectures: the list of slides or screens with their state, the original slide next to the new one (a lecture screen at phone, tablet or desktop width, with the slides it came from), Overview and Checks tabs, delete with undo, "Change this slide" with a proposed change to accept or reject, a full preview, and downloads (PDF, PowerPoint, one slide, or HTML). Generated pages load in a sandboxed iframe through `ss-page-frame`, which refuses any address that is not one of the API's page URLs.

Figures and AI text: the Figures tab lists each figure with its versions (original, diagram, AI pictures) and whether it could be verified; the figure editor shows the original next to a version, edits chart numbers, and makes a new picture with the image model; "Needs your approval" lists the text the model wrote, to approve; "Compare with original" shows a screen next to its slides.

Account: Profile and settings (name, university, department, photo, password, appearance, sign in methods; changing the password logs out everywhere and says so on the log in page), Usage and plan (this month against the limit, spend per day and per project; paid plans are shown but not on sale), and Help (guides in `features/help/help-content.ts`, search, common questions). Admin, for the admin role only: Costs, Errors, Runs with filters kept in the address, one run's attempts and its `run.json`, Users (each lecturer's model and limit) and Models. The month picker is `?month=`.

Dropdowns use `ss-dropdown` (`shared/ui/dropdown`), never a native `<select>`: a button and a CDK listbox drawn like the course menu, with the listbox roles, arrow keys, typing to jump, Escape, and focus back on the button. It works with `[value]`/`(valueChange)` or a form control.

The template screens show a "Coming soon" page until the lab has templates. Editing and removing AI written text waits for the lab. Contact support in Help needs `supportEmail` in `src/environments`; while it is empty the page says to ask the admin.
