import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { Dialog } from '@angular/cdk/dialog';
import { CdkMenu, CdkMenuItem, CdkMenuTrigger } from '@angular/cdk/menu';
import { Title } from '@angular/platform-browser';
import { Router, RouterLink } from '@angular/router';
import { Observable, concatMap, filter, from, last, switchMap } from 'rxjs';

import { AcademicReviewData, EditorApi } from '../../core/data/editor.api';
import { AcademicReviewPanel } from './academic-review-panel';
import { ProjectsApi } from '../../core/data/projects.api';
import { WorkspaceStore } from '../../core/data/workspace.store';
import { toApiError } from '../../core/http/api-error';
import {
  Check,
  DownloadKind,
  EditorItem,
  Figure,
  FigurePlace,
  FigureSize,
  TextField,
  TextFit,
  EditorState,
  KIND_LABEL,
} from '../../core/models/editor.model';
import { MODE_LABEL, Project, slidesChoices } from '../../core/models/project.model';
import { plural } from '../../shared/utils/format';
import { Alert } from '../../shared/ui/alert/alert';
import { Button } from '../../shared/ui/button/button';
import { ConfirmDialog, ConfirmDialogData } from '../../shared/ui/dialog/confirm-dialog';
import { Icon } from '../../shared/ui/icon/icon';
import { IconButton } from '../../shared/ui/icon-button/icon-button';
import { IconName } from '../../shared/ui/icon/icons';
import { PageFrame } from '../../shared/ui/page-frame/page-frame';
import { BadgeStatus, StatusBadge } from '../../shared/ui/status-badge/status-badge';
import { ScreenSketch } from '../../shared/ui/screen-sketch/screen-sketch';
import { ActionQueue } from './action-queue';
import { CompareDialog, CompareDialogData } from './compare-dialog';
import { ADD_TEXT, EditTextPanel, removable } from './edit-text-panel';
import { EditorInspector } from './editor-inspector';
import { SourceLines } from './source-lines';
import { FigureEditor } from './figure-editor';
import { ProposedChange } from './proposed-change';
import { PreviewDialog, PreviewDialogData } from './preview-dialog';

type Device = 'phone' | 'tablet' | 'desktop';

const DEVICE_WIDTH: Record<Device, number> = { phone: 390, tablet: 820, desktop: 1280 };
const STATE_ICON: Record<EditorItem['state'], IconName> = {
  pass: 'check-circle',
  review: 'alert',
  fail: 'x-circle',
};
const STATE_WORD: Record<EditorItem['state'], string> = {
  pass: 'passed',
  review: 'needs review',
  fail: 'failed',
};

/** The figures listed for one slide or screen. A lecture screen lists only the figures it shows: a
 * quiz made from slides 8 to 58 showed a diagram of one of them. A template slide also lists its old
 * slides' figures it left out. The AI picture place of a creative slide is numbered by the new
 * slide, not an old one: "s6a1" is new slide 6's, and new slide 2, written from old slides 2 to 6,
 * listed it too (row 198). */
export function figuresOf(item: EditorItem, figures: Figure[], lesson: boolean): Figure[] {
  if (lesson) return figures.filter((f) => item.figure_ids.includes(f.id));
  return figures.filter(
    (f) => item.figure_ids.includes(f.id) || (!f.slot && item.source_slides.includes(f.slide)),
  );
}

/** An empty place for a new AI picture on `slide`, before its first picture is made (row 248). */
export function newPlace(id: string, slide: number): Figure {
  return {
    id,
    slide,
    kind: 'picture',
    status: 'waiting',
    versions: [{ key: 'original', label: 'No picture', on_page: true }],
    can_new_picture: true,
    chart: null,
    slot: true,
  };
}

/** "slides 4 to 5", "slide 6". */
export function slidesText(numbers: number[]): string {
  if (!numbers.length) return '';
  const sorted = [...numbers].sort((a, b) => a - b);
  if (sorted.length === 1) return `slide ${sorted[0]}`;
  return `slides ${sorted[0]} to ${sorted[sorted.length - 1]}`;
}

/** "17" or "17–18": the screens a section of a lecture is shown on. */
export function screensText(item: EditorItem): string {
  const screens = item.screens ?? [];
  if (screens.length < 2) return String(item.number);
  return `${screens[0]}–${screens[screens.length - 1]}`;
}

/** Characters a file name can not have on Windows, macOS or Linux (slashes become hyphens). */
const UNSAFE = /[<>:"|?*]+/g;

/**
 * "EECE455-632 - Chapter 1 - Interactive.html": the course, then the project, so downloads of
 * several courses stay apart in one folder. A course code such as "EECE455/632" loses its slash.
 */
export function downloadName(
  course: string,
  title: string,
  slide: number | undefined,
  extension: string,
): string {
  const clean = (text: string) =>
    text
      .replace(/[\\/]+/g, '-')
      .replace(UNSAFE, '')
      .replace(/\s+/g, ' ')
      .trim();
  const parts = [clean(course), clean(title) || 'SlideShift'].filter(Boolean);
  const base = parts.join(' - ') + (slide ? ` - slide ${slide}` : '');
  return `${base}.${extension}`;
}

/** The key of the title screen row: not a section, so it can not be edited, deleted or changed. */
export const TITLE_KEY = 'title-screen';

/** The target of a text edit: a lecture's title screen is the section "title" (row 276). */
export function textKey(key: string): string {
  return key === TITLE_KEY ? 'title' : key;
}

/** The key of the closing Thank you slide: drawn by code from the course setting (row 222), so
 * it is only viewed, like the title screen (row 237: the deck had it, the editor did not). */
export const THANK_YOU_KEY = 'thank-you';

/** The Thank you slide that ends a deck, as the last row of the list. */
export function thankYouRow(number: number): EditorItem {
  return { ...titleRow(), key: THANK_YOU_KEY, number, screens: [], title: 'Thank you' };
}

/** The title screen a lecture as slides opens on, as a row of the list. */
/**
 * The row on screen. A proposed change shows on the slide or section it is for: shown on another
 * slide, it was named after that one, "Proposed change to slide 8" for a change to slide 9, and the
 * lecturer accepted it thinking of slide 8 (run 9db95dd785f7, row 334). Otherwise the chosen row, or
 * the first one: a lecture opens on its title screen, screen 1 (row 240).
 */
export function shownRow(
  rows: EditorItem[],
  selected: string | null,
  target?: string | null,
): EditorItem | null {
  return (
    (target ? rows.find((i) => i.key === target) : undefined) ??
    rows.find((i) => i.key === selected) ??
    rows.at(0) ??
    null
  );
}

export function titleRow(state: EditorItem['state'] = 'pass', texts: TextField[] = []): EditorItem {
  return {
    texts,
    key: TITLE_KEY,
    number: 1,
    screens: [1],
    title: 'Title screen',
    kind: 'title',
    source_slides: [],
    state,
    reason: '',
    deleted: false,
    edited: false,
    figures: 0,
    figure_ids: [],
    unapproved_ai_text: 0,
    checks: [],
  };
}

export function checkSummary(checks: Check[]): string {
  const passed = checks.filter((c) => c.status === 'pass').length;
  const open = checks.filter((c) => !c.accepted);
  const warn = open.filter((c) => c.status === 'warn').length;
  const failed = open.filter((c) => c.status === 'fail').length;
  const accepted = checks.length - open.length;
  const parts = [`${passed} passed`];
  if (accepted) parts.push(`${accepted} accepted`);
  if (warn) parts.push(plural(warn, 'warning'));
  if (failed) parts.push(`${failed} failed`);
  return parts.join(' · ');
}

/**
 * Figma "Editor · Template" and "Editor · Lesson": the list of slides or screens, the
 * original next to the result, checks, delete with undo, a change through a prompt with a
 * preview to accept, preview and download. Nothing changes the page until the lecturer
 * accepts it, and every change is rebuilt and checked again by the pipeline.
 */
@Component({
  selector: 'ss-editor-page',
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
    ScreenSketch,
    EditorInspector,
    SourceLines,
    FigureEditor,
    ProposedChange,
    EditTextPanel,
    AcademicReviewPanel,
  ],
  templateUrl: './editor-page.html',
  styleUrl: './editor-page.css',
  // Nothing shows until the project is known: one still being made goes to its progress page, and
  // the editor flashed before it (row 212).
  host: { '[hidden]': 'waiting()' },
})
export class EditorPage {
  /** Route parameter. */
  readonly id = input.required<string>();

  protected readonly api = inject(EditorApi);
  private readonly projects = inject(ProjectsApi);
  private readonly dialog = inject(Dialog);
  private readonly router = inject(Router);
  private readonly title = inject(Title);
  private readonly workspace = inject(WorkspaceStore);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);

  protected readonly project = signal<Project | null>(null);
  protected readonly state = signal<EditorState | null>(null);
  private readonly inspector = viewChild(EditorInspector);
  protected readonly selectedKey = signal<string | null>(null);
  protected readonly device = signal<Device>('desktop');
  /** Actions made while another runs wait their turn and are done in order (row 257). */
  private readonly actions = new ActionQueue<EditorState>(
    (next) => {
      this.state.set(next);
      this.workspace.loadUsage();
    },
    (e) => this.error.set(toApiError(e).message),
  );
  protected readonly busy = this.actions.busy;
  protected readonly queued = this.actions.waiting;
  protected readonly error = signal<string | null>(null);
  /** The project is not loaded yet, or it is still being made and the progress page opens. */
  protected readonly waiting = computed(
    () => !this.error() && (!this.project() || this.project()?.status === 'processing'),
  );
  protected readonly notice = signal<{ text: string; undo: boolean } | null>(null);
  /** The figure open in the figure editor, by id. */
  protected readonly openFigureId = signal<string | null>(null);
  /** Goes up each time a figure is opened from New picture with AI: the editor then focuses its prompt. */
  protected readonly focusPrompt = signal(0);
  protected readonly promptOpen = signal(false);
  protected readonly lookPreview = signal(false);
  /** Template mode only: hides the slide list and the review panel so the original and the
   * template slide sit side by side (Figma "Editor · Template · Side by side"). */
  protected readonly focus = signal(false);
  /** Hides only the slide or screen list, so the centre gets wider and the slides bigger. */
  protected readonly listHidden = signal(false);
  /** Edit text: the right hand panel shows a field for every text of the slide or screen. */
  protected readonly editing = signal(false);
  /** Academic & Scientific Equation Verification Review Center drawer state. */
  protected readonly academicOpen = signal(false);
  protected readonly academicSlide = signal<number | null>(null);
  protected readonly academicData = signal<AcademicReviewData | null>(null);
  protected readonly academicLoading = signal(false);
  protected readonly academicError = signal<string | null>(null);
  protected readonly academicPending = computed(
    () => this.academicData()?.summary.pending_user_decisions ?? 0,
  );
  protected readonly academicUnresolvedCrit = computed(
    () => this.academicData()?.summary.unresolved_critical_issues ?? 0,
  );

  protected openAcademicReview(slide: number | null = null): void {
    this.academicSlide.set(slide);
    this.academicOpen.set(true);
    this.loadAcademicReview();
  }

  protected loadAcademicReview(): void {
    const pid = this.id();
    if (!pid) return;
    this.academicLoading.set(true);
    this.academicError.set(null);
    this.api.academicReview(pid).subscribe({
      next: (res) => {
        this.academicData.set(res);
        this.academicLoading.set(false);
      },
      error: (e) => {
        this.academicError.set(toApiError(e).message);
        this.academicLoading.set(false);
      },
    });
  }

  private readonly academicPageVersion = signal(0);

  protected onAcademicUpdated(next: AcademicReviewData): void {
    const revised = this.academicData()?.revisions.length !== next.revisions.length;
    this.academicData.set(next);
    this.api.state(this.id()).subscribe({
      next: (st) => {
        this.state.set(st);
        if (revised) this.academicPageVersion.update((version) => version + 1);
      },
      error: () => {
        // Keep the academic review result available if refreshing the editor fails.
      },
    });
  }

  protected downloadAcademicReport(): void {
    this.api.downloadAcademicReport(this.id()).subscribe((blob) => {
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `academic_verification_report_${this.id().slice(0, 8)}.md`;
      a.click();
      URL.revokeObjectURL(url);
    });
  }
  /** New words by field path, not saved yet. */
  protected readonly draft = signal<Record<string, string>>({});
  /** The fit check of the current draft. Null until checked, and again after any change. */
  protected readonly fit = signal<TextFit | null>(null);

  protected readonly stateIcon = STATE_ICON;
  protected readonly stateWord = STATE_WORD;
  protected readonly kindLabel = (kind: string) => KIND_LABEL[kind] ?? kind;
  protected readonly slidesText = slidesText;
  protected readonly checkSummary = checkSummary;
  protected readonly screensText = screensText;
  protected readonly deviceWidth = DEVICE_WIDTH;
  protected readonly thankYouKey = THANK_YOU_KEY;

  protected readonly lesson = computed(() => this.state()?.mode === 'lesson');
  protected readonly nativePowerPoint = computed(() => slidesChoices(this.state()?.mode));
  protected readonly focused = computed(() => this.focus() && !this.lesson());
  protected readonly noun = computed(() => (this.lesson() ? 'screen' : 'slide'));
  protected readonly items = computed(() => (this.state()?.items ?? []).filter((i) => !i.deleted));
  /** The lecture title or subtitle was written by the model and is not approved yet. */
  protected readonly titleWaits = computed(() =>
    (this.state()?.ai_texts ?? []).some((t) => t.item_key === null && !t.approved),
  );
  /** The rows of the list: the items, after the title screen when the lecture has one. */
  protected readonly rows = computed(() => {
    const items = this.items();
    const rows = this.titleScreen()
      ? [titleRow(this.titleWaits() ? 'review' : 'pass', this.state()?.title_texts ?? []), ...items]
      : items;
    // A course that ends with a Thank you: the deck's last slide or the lecture's last screen,
    // after the last one the list has (row 237).
    if (!this.state()?.thank_you) return rows;
    const last = rows.at(-1);
    return [...rows, thankYouRow((last?.screens?.at(-1) ?? last?.number ?? 0) + 1)];
  });
  protected readonly current = computed<EditorItem | null>(() => {
    return shownRow(this.rows(), this.selectedKey(), this.state()?.patch?.target);
  });
  /** The title screen or the Thank you slide is shown: made by code, so only viewed. */
  protected readonly onTitle = computed(() =>
    [TITLE_KEY, THANK_YOU_KEY].includes(this.current()?.key ?? ''),
  );
  protected readonly comparingLook = computed(
    () =>
      this.lookPreview() &&
      !!this.state()?.suggested_look &&
      !!this.current()?.kind &&
      !this.onTitle() &&
      !this.editing(),
  );
  protected readonly onThankYou = computed(() => this.current()?.key === THANK_YOU_KEY);
  protected readonly position = computed(() => {
    const current = this.current();
    return current ? this.rows().indexOf(current) : -1;
  });
  /** What the student counts: for a lecture as slides, the title screen and split parts too. */
  protected readonly screenCount = computed(() =>
    Math.max((this.lesson() && this.state()?.screen_count) || 0, this.rows().at(-1)?.number ?? 0),
  );
  /** A lecture as slides opens on a title screen that no section of the list shows. */
  protected readonly titleScreen = computed(
    () => this.lesson() && (this.items().at(0)?.screens?.[0] ?? 1) > 1,
  );
  protected readonly attention = computed(
    () => this.items().filter((i) => i.state !== 'pass').length,
  );
  protected readonly version = computed(() => this.state()?.edit_count ?? 0);
  /** AI pictures made by the run that still wait for the lecturer, in the whole deck. */
  protected readonly waitingPictures = computed(
    () => (this.state()?.figures ?? []).filter((f) => f.status === 'waiting').length,
  );
  /** A lecture screen's own findings (changed words, figures to compare) come first, then the
   * checks of the whole page. A template slide is checked on its own. */
  protected readonly checks = computed(() =>
    this.lesson()
      ? [
          ...(this.current()?.checks ?? []).map((c) => ({ ...c, scope: 'screen' as const })),
          ...(this.state()?.page_checks ?? []).map((c) => ({ ...c, scope: 'page' as const })),
        ]
      : (this.current()?.checks ?? []),
  );
  /** Figures shown on the current slide or screen (and, for a slide, the ones it left out). */
  protected readonly currentFigures = computed(() => {
    const item = this.current();
    const all = this.state()?.figures ?? [];
    if (!item) return [];
    return figuresOf(item, all, this.lesson());
  });
  protected readonly currentTexts = computed(() => {
    const key = this.current()?.key;
    // The lecture title and subtitle belong to no section: they are on the title screen.
    const own = key === TITLE_KEY ? null : key;
    return (this.state()?.ai_texts ?? []).filter((t) => t.item_key === own);
  });
  /**
   * A new AI picture place, before its first picture is made (row 248): an empty place the
   * picture editor opens on, so the prompt and New picture with AI work as for any picture.
   */
  private readonly draftFigure = signal<{ figure: Figure; section: string } | null>(null);
  protected readonly openFigure = computed(() => {
    const id = this.openFigureId();
    const draft = this.draftFigure();
    return (
      this.currentFigures().find((f) => f.id === id) ??
      (draft?.figure.id === id ? draft.figure : null)
    );
  });
  protected readonly openFigureNumber = computed(
    () => this.currentFigures().findIndex((f) => f.id === this.openFigureId()) + 1,
  );
  /** The small previews in the picture cards: any figure, any version. */
  protected readonly figureThumb = computed(() => {
    const s = this.state();
    const version = this.version();
    return (id: string, key: string) =>
      s ? this.api.figureUrl(s.project_id, id, key, s.page_token, version) : '';
  });
  protected readonly figureUrlFor = computed(() => {
    const s = this.state();
    const id = this.openFigureId();
    const version = this.version();
    return (key: string) =>
      s && id ? this.api.figureUrl(s.project_id, id, key, s.page_token, version) : '';
  });
  protected readonly badge = computed<{ status: BadgeStatus; label: string }>(() => {
    const failed = this.items().filter((i) => i.state === 'fail').length;
    if (failed)
      return {
        status: 'failed',
        label: `${failed} ${failed === 1 ? this.noun() : this.noun() + 's'} failed`,
      };
    if (this.attention()) return { status: 'needs_review', label: 'Needs review' };
    return { status: 'passed', label: 'Ready' };
  });
  protected readonly meta = computed(() => {
    const p = this.project();
    if (!p) return '';
    const count = this.screenCount();
    const what = this.lesson()
      ? `${plural(count, 'screen')} from ${plural(p.slide_count, 'slide')}`
      : plural(count, 'slide');
    return `${p.course.code} · ${MODE_LABEL[p.mode]} · ${what}`;
  });

  constructor() {
    effect(() => {
      const id = this.id();
      untracked(() => {
        this.lookPreview.set(false);
        this.load(id);
      });
    });
  }

  // ---------------------------------------------------------------- urls

  protected pageUrl(name: string): string {
    const s = this.state();
    return s
      ? this.api.pageUrl(
          s.project_id,
          name,
          s.page_token,
          this.version() + this.academicPageVersion(),
        )
      : '';
  }

  protected currentPage(): string {
    const item = this.current();
    if (!item) return '';
    // The whole lecture opens on its title screen.
    if (item.key === TITLE_KEY) return this.pageUrl('lesson');
    if (item.key === THANK_YOU_KEY) return this.pageUrl('thank-you');
    return this.pageUrl(this.lesson() ? `screen-${item.key}` : `slide-${item.key}`);
  }

  /** The new slide, small, for the list. Screens of a lecture have no picture of their own. */
  protected pictureUrl(item: EditorItem): string {
    const s = this.state();
    if (!s || this.brokenPictures().has(item.key)) return '';
    if (!this.lesson()) {
      return item.picture
        ? this.api.pictureUrl(s.project_id, item.key, s.page_token, item.picture)
        : '';
    }
    // A lecture in slides style: the screen as the student sees it. The title screen is screen 1
    // and takes the version of the page from the first section.
    const version = item.key === TITLE_KEY ? this.items().at(0)?.picture : item.picture;
    const screen = item.screens?.[0];
    return version && screen
      ? this.api.screenPictureUrl(s.project_id, screen, s.page_token, version)
      : '';
  }

  /** Rows whose picture could not be loaded show their sketch instead. */
  protected readonly brokenPictures = signal<ReadonlySet<string>>(new Set());

  protected pictureFailed(key: string): void {
    this.brokenPictures.update((keys) => new Set(keys).add(key));
  }

  protected originalUrl(slide: number): string {
    const s = this.state();
    return s ? this.api.originalUrl(s.project_id, slide, s.page_token) : '';
  }

  // ------------------------------------------------------------- actions

  protected select(item: EditorItem): void {
    this.stopEditing();
    this.selectedKey.set(item.key);
    this.openFigureId.set(null);
    this.notice.set(null);
    this.revealInList();
  }

  /** Creative slides: shows the new slide with this key (from a source line or the Text tab). */
  protected goToSlide(key: number): void {
    const item = this.rows().find((i) => i.key === String(key));
    if (item) this.select(item);
  }

  /** Creative slides: a line that is on no slide goes on a slide. Built and checked again. */
  protected addLine(change: { line: string; slide: number }): void {
    const s = this.state();
    if (!s) return;
    this.run(
      'Adding the line',
      this.api.line(s.project_id, { action: 'add_line', line: change.line, slide: change.slide }),
    ).subscribe((next) => {
      if (!next) return;
      this.goToSlide(change.slide);
      this.notice.set({ text: 'The line was added to the slide.', undo: true });
    });
  }

  /** Creative slides: the lecturer leaves a line out on purpose. No page changes. */
  protected leaveLine(line: string): void {
    const s = this.state();
    if (!s) return;
    this.run('Saving', this.api.line(s.project_id, { action: 'leave_line', line })).subscribe(
      (next) => {
        if (next) this.notice.set({ text: 'The line stays out of the slides.', undo: true });
      },
    );
  }

  /** Keeps the chosen row in view in the list, after the arrows or a jump moved past it. */
  private revealInList(): void {
    afterNextRender(
      () => {
        const row = this.host.nativeElement.querySelector('.list [aria-current="true"]');
        const list = row?.closest('.list');
        if (!row || !list) return;
        // Only when the row is out of view, or under the list's sticky heading.
        const box = list.getBoundingClientRect();
        const top = box.top + (list.querySelector('.list__head')?.clientHeight ?? 0);
        const at = row.getBoundingClientRect();
        if (at.top < top || at.bottom > box.bottom) row.scrollIntoView({ block: 'center' });
      },
      { injector: this.injector },
    );
  }

  protected step(delta: number): void {
    const next = this.rows()[this.position() + delta];
    if (next) this.select(next);
  }

  protected remove(): void {
    const item = this.current();
    const s = this.state();
    if (!item || !s || this.onTitle()) return;
    const ref = this.dialog.open<boolean, ConfirmDialogData>(ConfirmDialog, {
      data: {
        title: `Delete ${this.noun()} ${item.number}?`,
        message: `"${item.title}" is taken out and the ${
          this.lesson() ? 'page is' : 'slides are'
        } checked again. You can undo it.`,
        confirmLabel: `Delete ${this.noun()}`,
        danger: true,
      },
      role: 'alertdialog',
      ariaLabel: `Delete ${this.noun()}`,
    });
    ref.closed
      .pipe(
        filter((ok) => ok === true),
        switchMap(() => this.run('Deleting', this.api.deleteItem(s.project_id, s.mode, item.key))),
      )
      .subscribe((next) => {
        if (!next) return;
        const items = next.items.filter((i) => !i.deleted);
        const index = this.position() - (this.titleScreen() ? 1 : 0);
        this.selectedKey.set(items[Math.min(index, items.length - 1)]?.key ?? null);
        this.notice.set({
          text: `${this.noun() === 'slide' ? 'Slide' : 'Screen'} ${item.number} deleted.`,
          undo: true,
        });
      });
  }

  protected undo(): void {
    const s = this.state();
    if (!s?.can_undo) return;
    this.run('Undoing', this.api.undo(s.project_id)).subscribe((next) => {
      if (next) this.notice.set({ text: 'Your last edit was undone.', undo: false });
    });
  }

  protected propose(prompt: string): void {
    const s = this.state();
    const item = this.current();
    if (!s || !item || this.onTitle()) return;
    this.run(
      'Asking the model',
      this.api.proposeChange(s.project_id, s.mode, item.key, prompt),
    ).subscribe();
  }

  protected accept(): void {
    const s = this.state();
    if (!s) return;
    // The changed slide stays on screen once the proposal closes (row 334).
    if (s.patch?.target) this.selectedKey.set(s.patch.target);
    this.run('Applying the change', this.api.acceptChange(s.project_id)).subscribe((next) => {
      if (next) this.notice.set({ text: 'Change accepted. You can undo it.', undo: true });
    });
  }

  protected reject(): void {
    const s = this.state();
    if (s) this.run('Rejecting', this.api.rejectChange(s.project_id)).subscribe();
  }

  protected showFigure(figureId: string, prompt: boolean): void {
    // The count only goes up, and reaches the editor only when this open asks for the prompt, so
    // Edit picture never puts the cursor in it, also in an editor that is already open.
    if (prompt) this.focusPrompt.update((count) => count + 1);
    this.promptOpen.set(prompt);
    this.error.set(null); // an older error is not about this picture
    this.openFigureId.set(figureId);
  }

  protected chooseFigure(choice: { figure: string; key: string }): void {
    const s = this.state();
    if (!s) return;
    this.run(
      'Updating the figure',
      this.api.chooseFigure(s.project_id, choice.figure, choice.key),
    ).subscribe((next) => {
      if (next) this.notice.set({ text: 'Figure updated and checked again.', undo: true });
    });
  }

  protected cropFigure(figureId: string, crop: { version: string; box: number[] }): void {
    const s = this.state();
    if (!s) return;
    const whole = crop.box.join() === '0,0,1,1';
    this.run(
      whole ? 'Removing the crop' : 'Cropping the picture',
      this.api.cropFigure(s.project_id, figureId, crop.version, crop.box),
    ).subscribe((next) => {
      if (next)
        this.notice.set({
          text: whole ? 'Crop removed and checked again.' : 'Picture cropped and checked again.',
          undo: true,
        });
    });
  }

  protected redrawFigure(figureId: string): void {
    const state = this.state();
    if (!state) return;
    this.run(
      'Preparing a redraw from the source page',
      this.api.redrawFigure(state.project_id, figureId),
    ).subscribe();
  }

  protected cutFigure(figureId: string, box: number[]): void {
    const s = this.state();
    if (!s) return;
    this.run('Cutting from the slide', this.api.cutFigure(s.project_id, figureId, box)).subscribe(
      (next) => {
        if (next)
          this.notice.set({ text: 'Figure cut from the slide and checked again.', undo: true });
      },
    );
  }

  /** The slide whose new explanation is on the page, waiting for Keep, Try again or Discard. */
  protected readonly explained = signal<string | null>(null);
  /** Which one Try again repeats: Transform slide or Explain with an animation. */
  private explainStyle: 'transform' | 'illustrate' = 'transform';

  /** Explain with an animation: the explanation is made and put on the slide at once (the backend keeps it
   * as a version and uses it), so the lecturer sees it where it will be, then keeps it or not. */
  protected explainSlide(style: 'transform' | 'illustrate' = this.explainStyle): void {
    this.explainStyle = style;
    const s = this.state();
    const item = this.current();
    if (!s || !item) return;
    // The deck's slide number (7, 10, 17...), not the position in this project (1, 2, 3).
    const number = item.source_slides?.[0] ?? (Number(item.key) || item.number);
    const key = item.key;
    this.notice.set(null);
    this.run(
      style === 'illustrate'
        ? 'Drawing an illustration of the idea (about 40 seconds)'
        : 'Transforming the slide (about 40 seconds)',
      this.api.explainSlide(s.project_id, number, style),
    ).subscribe((next) => {
      if (next) this.explained.set(key);
    });
  }

  /** Keep the explanation on the slide. */
  protected keepExplanation(): void {
    this.explained.set(null);
    this.notice.set({ text: 'The explanation stays on the slide.', undo: false });
  }

  /** Take it off and forget it: two undos, the choice and then the version. Then, if asked, a new one. */
  protected discardExplanation(again = false): void {
    const s = this.state();
    if (!s) return;
    this.explained.set(null);
    this.run('Taking the explanation off', this.api.undo(s.project_id))
      .pipe(
        filter((next): next is EditorState => !!next),
        concatMap(() => this.run('Taking the explanation off', this.api.undo(s.project_id))),
      )
      .subscribe((next) => {
        if (!next) return;
        if (again) this.explainSlide();
        else
          this.notice.set({
            text: 'The explanation was discarded. The slide is as before.',
            undo: false,
          });
      });
  }

  protected figureBackground(figureId: string, change: { version: string; remove: boolean }): void {
    const s = this.state();
    if (!s) return;
    this.run(
      change.remove ? 'Removing the background' : 'Putting the background back',
      this.api.figureBackground(s.project_id, figureId, change.version, change.remove),
    ).subscribe((next) => {
      if (next)
        this.notice.set({
          text: change.remove
            ? 'Background removed and checked again.'
            : 'Background put back and checked again.',
          undo: true,
        });
    });
  }

  protected checkFigure(figureId: string): void {
    const s = this.state();
    if (!s) return;
    this.run('Saving', this.api.checkFigure(s.project_id, figureId)).subscribe((next) => {
      if (next) this.notice.set({ text: 'Figure marked as checked by you.', undo: true });
    });
  }

  /** Approve every waiting AI picture of the slide, one after the other. */
  protected approveFigures(choices: { figure: string; key: string }[]): void {
    const s = this.state();
    if (!s || !choices.length) return;
    const calls = from(choices).pipe(
      concatMap((c) => this.api.chooseFigure(s.project_id, c.figure, c.key)),
      last(),
    );
    this.run('Updating the figures', calls).subscribe((next) => {
      if (next)
        this.notice.set({
          text: `${choices.length} AI pictures approved and checked again.`,
          undo: true,
        });
    });
  }

  protected reviewPictures(): void {
    const waiting = new Set(
      (this.state()?.figures ?? []).filter((f) => f.status === 'waiting').map((f) => f.id),
    );
    const first = this.items().find((i) => i.figure_ids.some((id) => waiting.has(id)));
    if (first) this.select(first);
    this.inspector()?.tab.set('figures');
  }

  protected readonly changedTexts = computed(() => {
    const fields = this.current()?.texts ?? [];
    const draft = this.draft();
    const changed: Record<string, string> = {};
    for (const field of fields) {
      const value = draft[field.path];
      if (value === undefined) continue;
      // An empty text removes the field (row 286); the title and a quiz question are never removed.
      if (value.trim() ? value.trim() !== field.value : removable(field.path))
        changed[field.path] = value.trim() ? value : '';
    }
    // Add text: the new paragraph, when it has words.
    const added = draft[ADD_TEXT];
    if (added?.trim()) changed[ADD_TEXT] = added;
    return changed;
  });
  protected readonly editWhere = computed(() => {
    const item = this.current();
    if (!item) return '';
    return this.lesson()
      ? `Screen ${screensText(item)} · ${this.kindLabel(item.kind)}`
      : `Slide ${item.number} · ${this.kindLabel(item.kind)} layout`;
  });

  protected startEditing(): void {
    this.focus.set(false);
    this.draft.set({});
    this.fit.set(null);
    this.notice.set(null);
    this.editing.set(true);
  }

  protected stopEditing(): void {
    this.editing.set(false);
    this.draft.set({});
    this.fit.set(null);
  }

  protected textEdited(change: { path: string; value: string }): void {
    this.draft.update((d) => {
      if (change.value === undefined) {
        // Cancel on a new paragraph takes it out of the draft.
        const rest = { ...d };
        delete rest[change.path];
        return rest;
      }
      return { ...d, [change.path]: change.value };
    });
    this.fit.set(null); // the words changed, so check again before saving
  }

  /**
   * Save and check: the slide is first built with the new words without saving. If it fits, the words
   * are saved. If not, the warning shows and the button becomes "Save anyway", which saves them as
   * they are (the Layout check then warns).
   */
  protected saveText(): void {
    const s = this.state();
    const item = this.current();
    const fields = this.changedTexts();
    if (!s || !item) return;
    if (!Object.keys(fields).length) {
      this.stopEditing();
      return;
    }
    // What each changed field showed when it was opened: the server refuses to save over a text that
    // another tab changed since (a new paragraph has nothing to compare).
    const was: Record<string, string> = {};
    for (const field of item.texts ?? []) {
      if (field.path in fields) was[field.path] = field.value;
    }
    const save = () =>
      this.run(
        'Saving your text',
        this.api.saveText(s.project_id, s.mode, textKey(item.key), fields, was),
      ).subscribe((next) => {
        if (!next) return;
        this.stopEditing();
        this.notice.set({ text: 'Text saved and checked again.', undo: true });
      });
    const fit = this.fit();
    if (fit && !fit.fits) {
      save();
      return;
    }
    this.error.set(null);
    this.actions
      .other(
        'Checking that the text fits',
        this.api.checkText(s.project_id, s.mode, textKey(item.key), fields, was),
      )
      .subscribe((result) => {
        if (!result) return;
        this.fit.set(result);
        if (result.fits) save();
      });
  }

  protected saveNumbers(values: (number | null)[][]): void {
    const s = this.state();
    const id = this.openFigureId();
    if (!s || !id) return;
    this.run('Drawing the chart again', this.api.figureNumbers(s.project_id, id, values)).subscribe(
      (next) => {
        if (next)
          this.notice.set({ text: 'Numbers saved. The chart says they are yours.', undo: true });
      },
    );
  }

  /** Write it for me in the figure editor: one small call to the text model, nothing changes. */
  protected readonly pictureDrafter = computed(() => {
    const projectId = this.state()?.project_id;
    return projectId ? (figureId: string) => this.api.pictureDraft(projectId, figureId) : null;
  });

  protected generatePicture(prompt: string): void {
    const s = this.state();
    const id = this.openFigureId();
    if (!s || !id) return;
    const draft = this.draftFigure();
    const section = draft?.figure.id === id ? draft.section : '';
    this.run(
      draft?.figure.id === id
        ? 'Checking for room, then asking the image model'
        : 'Asking the image model',
      this.api.newPicture(s.project_id, id, prompt, section),
    ).subscribe((next) => {
      if (next && draft?.figure.id === id) this.draftFigure.set(null);
    });
  }

  /** Accept anyway, or take it back (row 261): no rebuild, the slide's state and counts follow. */
  protected acceptCheck(change: { check: string; page: boolean; accept: boolean }): void {
    const s = this.state();
    const item = this.current();
    if (!s || !item) return;
    const key = change.page ? 'page' : item.key;
    this.run(
      change.accept ? 'Accepting' : 'Taking it back',
      this.api.acceptCheck(s.project_id, key, change.check, change.accept),
    ).subscribe((next) => {
      if (next)
        this.notice.set({
          text: change.accept ? 'Accepted. It is listed under Accepted by you.' : 'Taken back.',
          undo: true,
        });
    });
  }

  /** Add an AI picture to a slide or screen that has none: opens an empty place (row 248). */
  protected addPicture(): void {
    const item = this.current();
    if (!item) return;
    const slide = this.lesson() ? (item.source_slides[0] ?? 0) : item.number;
    if (!slide) return;
    const taken = (this.state()?.figures ?? [])
      .map((f) => new RegExp(`^s${slide}a([0-9]+)$`).exec(f.id))
      .map((m) => (m ? Number(m[1]) : 0));
    const id = `s${slide}a${Math.max(0, ...taken) + 1}`;
    this.draftFigure.set({ figure: newPlace(id, slide), section: this.lesson() ? item.key : '' });
    this.showFigure(id, true);
  }

  protected figureLook(
    figureId: string,
    look: { size: FigureSize } | { place: FigurePlace },
  ): void {
    const s = this.state();
    if (!s) return;
    this.run(
      'size' in look ? 'Resizing the picture' : 'Moving the picture',
      this.api.figureLook(s.project_id, figureId, look),
    ).subscribe((next) => {
      if (next) this.notice.set({ text: 'Picture updated and checked again.', undo: true });
    });
  }

  protected approve(textId: string): void {
    const s = this.state();
    if (s) this.run('Saving', this.api.approveText(s.project_id, textId, true)).subscribe();
  }

  /** Take a question out of this quiz (row 278): the page is built and checked again, with Undo. */
  protected removeQuestion(question: string): void {
    const s = this.state();
    const key = this.current()?.key;
    if (!s || !key) return;
    this.run(
      'Removing the question',
      this.api.deleteQuestion(s.project_id, key, question),
    ).subscribe((next) => {
      if (next)
        this.notice.set({ text: 'Question removed and the quiz numbered again.', undo: true });
    });
  }

  protected markReviewed(reviewed: boolean): void {
    const s = this.state();
    const key = this.current()?.key;
    if (s && key)
      this.run('Saving', this.api.markReviewed(s.project_id, key, reviewed)).subscribe();
  }

  protected revoke(textId: string): void {
    const s = this.state();
    if (s) this.run('Saving', this.api.approveText(s.project_id, textId, false)).subscribe();
  }

  protected compare(): void {
    const s = this.state();
    const item = this.current();
    if (!s || !item) return;
    const waiting = this.currentTexts().filter((t) => !t.approved).length;
    this.dialog.open<void, CompareDialogData>(CompareDialog, {
      data: {
        number: item.number,
        slides: item.source_slides.map((n) => ({ number: n, url: this.originalUrl(n) })),
        screenUrl: this.currentPage(),
        note: waiting
          ? `${waiting} piece${waiting === 1 ? '' : 's'} of AI written text on this screen ${waiting === 1 ? 'needs' : 'need'} your approval. Everything else should come from the slides.`
          : 'Everything on this screen comes from the slides or was approved by you.',
      },
      ariaLabel: `Compare screen ${item.number} with its slides`,
    });
  }

  protected download(kind: DownloadKind, profile?: 'native_powerpoint'): void {
    const s = this.state();
    const p = this.project();
    if (!s || !p) return;
    const slide = kind === 'slide_pdf' ? Number(this.current()?.key) : undefined;
    this.error.set(null);
    this.actions
      .other('Preparing the download', this.api.download(s.project_id, kind, slide, profile))
      .subscribe((blob) => {
        if (!blob) return;
        const extension = kind === 'slide_pdf' ? 'pdf' : kind === 'pptx_template' ? 'pptx' : kind;
        const name = downloadName(p.course.code, p.title, slide, extension);
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = name;
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      });
  }

  protected reviewFirst(): void {
    const first = this.items().find((i) => i.state !== 'pass');
    if (first) this.select(first);
  }

  /**
   * "N need review" in the list: the first slide or screen that needs review, then, pressed
   * again while on one, the next one after it (back to the first after the last).
   */
  protected reviewNext(): void {
    const flagged = this.rows().filter((i) => i.state !== 'pass');
    if (!flagged.length) return;
    const current = this.current();
    const here = current && current.state !== 'pass' ? this.rows().indexOf(current) : -1;
    const next =
      here < 0 ? flagged[0] : (flagged.find((i) => this.rows().indexOf(i) > here) ?? flagged[0]);
    this.select(next);
  }

  protected preview(): void {
    const s = this.state();
    if (!s) return;
    const pages = this.lesson()
      ? [{ url: this.pageUrl('lesson'), label: 'The whole lecture' }]
      : [
          ...this.items().map((i) => ({
            url: this.pageUrl(`slide-${i.key}`),
            label: `Slide ${i.number}`,
          })),
          // The course ends its decks with a Thank you, drawn by code (row 222).
          ...(s.thank_you ? [{ url: this.pageUrl('thank-you'), label: 'Thank you' }] : []),
        ];
    this.dialog.open<void, PreviewDialogData>(PreviewDialog, {
      data: { title: this.project()?.title ?? 'Preview', lesson: this.lesson(), pages },
      ariaLabel: 'Preview',
      panelClass: 'ss-fullscreen-dialog',
      width: '100vw',
      height: '100dvh',
      maxWidth: '100vw',
    });
  }

  // ------------------------------------------------------------- loading

  private load(id: string): void {
    this.projects.get(id).subscribe({
      next: (project) => {
        this.project.set(project);
        this.title.setTitle(`${project.title} · SlideShift`);
        if (project.status === 'processing') {
          void this.router.navigate(['/projects', id, 'progress'], { replaceUrl: true });
        } else if (project.mode === 'video') {
          // A video project has no editor: its page shows the chapter videos.
          void this.router.navigate(['/projects', id, 'video'], { replaceUrl: true });
        }
      },
      error: (e: unknown) => this.error.set(toApiError(e).message),
    });
    this.api.state(id).subscribe({
      next: (state) => {
        this.state.set(state);
        this.loadAcademicReview();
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

  /** Runs one editor call, shows what is happening, and keeps the newest state. */
  /** Every action goes through one queue, in order (row 257: see action-queue.ts). */
  private run(label: string, call: Observable<EditorState>): Observable<EditorState | null> {
    this.error.set(null);
    return this.actions.run(label, call);
  }
}
