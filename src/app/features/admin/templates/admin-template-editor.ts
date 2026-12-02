import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { Dialog } from '@angular/cdk/dialog';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import {
  Observable,
  catchError,
  debounceTime,
  distinctUntilChanged,
  filter,
  map,
  of,
  switchMap,
} from 'rxjs';

import { TemplatesApi } from '../../../core/data/templates.api';
import { toApiError } from '../../../core/http/api-error';
import {
  AdminTemplate,
  ExamplePage,
  GeneratedTemplate,
  TemplateKind,
} from '../../../core/models/template.model';
import { Alert } from '../../../shared/ui/alert/alert';
import { Button } from '../../../shared/ui/button/button';
import { Icon } from '../../../shared/ui/icon/icon';
import { IconButton } from '../../../shared/ui/icon-button/icon-button';
import { ConfirmDialog, ConfirmDialogData } from '../../../shared/ui/dialog/confirm-dialog';
import { ExampleFrame } from '../../../shared/ui/example-frame/example-frame';
import { WizardApi } from '../../../core/data/wizard.api';
import { Palette } from '../../../core/models/wizard.model';
import { statusOf } from './admin-templates';
import { lintTemplate } from './template-lint';

export const PALETTES = [
  { name: 'SlideShift', colors: ['#0b6e85', '#4f9eaf', '#000000', '#ffffff'] },
  { name: 'Maroon', colors: ['#8b1a3a', '#d4a055', '#1f1f1f', '#ffffff'] },
  { name: 'Dark', colors: ['#d8c4b6', '#3e5879', '#f5efe7', '#213555'] },
];
const WIDTHS = { phone: 390, tablet: 768, desktop: 1280 } as const;
type Width = keyof typeof WIDTHS;
const KEY = /^[a-z][a-z0-9_-]{0,39}$/;

function sameColors(a: string[] | null, b: string[] | null): boolean {
  return (
    (a ?? []).map((c) => c.toLowerCase()).join() === (b ?? []).map((c) => c.toLowerCase()).join()
  );
}

/** "Ribbon Slides" gives "ribbon-slides": a suggested id from the name. */
/** The colours the editor opens in: the template's saved card colours, as lecturers see it in its
 * preview, else SlideShift's (row 287). */
export function openingColors(t: Pick<AdminTemplate, 'colors'>): string[] {
  return [...(t.colors ?? PALETTES[0].colors)];
}

export function keyFromName(name: string): string {
  const key = name
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  return /^[a-z]/.test(key) ? key : key ? `t-${key}`.slice(0, 40) : '';
}

/** What a new template has typed or generated for one kind. Each kind keeps its own. */
export interface KindDraft {
  key: string;
  keyTouched: boolean;
  name: string;
  description: string;
  css: string;
  idea: string;
  check: GeneratedTemplate['check'];
  /** The CSS that check was about. */
  checkedCss: string;
}

/**
 * The problems the generator's check found, while they are still about the CSS on screen. Once
 * the CSS is changed, or a check of the saved template is up to date, they are old news: the box
 * under the idea stayed after the fixed CSS passed Check (row 236).
 */
export function generatorProblems(
  check: GeneratedTemplate['check'],
  checkedCss: string,
  css: string,
  savedCheckCurrent: boolean,
): string[] {
  if (!check || check.passed || savedCheckCurrent || css !== checkedCss) return [];
  return check.problems.slice(0, 6);
}

export const EMPTY_DRAFT: KindDraft = {
  key: '',
  keyTouched: false,
  name: '',
  description: '',
  css: '',
  checkedCss: '',
  idea: '',
  check: null,
};

/**
 * Admin · Template editor: the CSS of a slide or lesson template with a live preview of the full
 * example in three palettes, the rules it breaks as it is typed, the server's full check, and
 * publishing. A built in template is read only and can be copied into a new one.
 */
@Component({
  selector: 'ss-admin-template-editor',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, Alert, Button, ExampleFrame, Icon, IconButton],
  templateUrl: './admin-template-editor.html',
  styleUrl: './admin-template-editor.css',
})
export class AdminTemplateEditor {
  private readonly api = inject(TemplatesApi);
  private readonly router = inject(Router);
  private readonly dialog = inject(Dialog);
  private readonly routeId = inject(ActivatedRoute).snapshot.paramMap.get('id') ?? 'new';

  protected readonly palettes = PALETTES;
  protected readonly widths = Object.keys(WIDTHS) as Width[];

  protected readonly template = signal<AdminTemplate | null>(null);
  protected readonly loadError = signal<string | null>(null);
  protected readonly isNew = computed(() => this.template() === null && this.routeId === 'new');
  protected readonly title = computed(() =>
    this.isNew()
      ? 'New template'
      : this.name() || (this.loadError() ? 'Template not found' : 'Loading…'),
  );
  protected readonly readOnly = computed(() => !!this.template()?.built_in);

  protected readonly kind = signal<TemplateKind>('slides');
  protected readonly key = signal('');
  private keyTouched = false;
  protected readonly name = signal('');
  protected readonly description = signal('');
  protected readonly css = signal('');
  protected readonly width = signal<Width>('desktop');

  protected readonly busy = signal<string | null>(null);
  /** The idea the model wrote, or the admin's own. Generate writes the CSS from it. */
  protected readonly idea = signal('');
  /** The check run while the model made the CSS (before it is saved). */
  protected readonly generatedCheck = signal<GeneratedTemplate['check']>(null);
  private readonly checkedCss = signal('');
  protected readonly generatedProblems = computed(() =>
    generatorProblems(
      this.generatedCheck(),
      this.checkedCss(),
      this.css(),
      !!this.template()?.check?.current,
    ),
  );
  protected readonly error = signal<string | null>(null);
  protected readonly notice = signal<string | null>(null);

  /** "Slide template · ribbon · Admin": what is being edited, under the name. */
  protected readonly meta = computed(() => {
    const kind = this.kind() === 'slides' ? 'Slide template' : 'Lesson template';
    const key = this.key();
    return [kind, key, this.readOnly() ? 'built in, read only' : 'Admin']
      .filter(Boolean)
      .join(' · ');
  });
  protected readonly lint = computed(() => lintTemplate(this.css(), this.kind()));
  protected readonly status = computed(() => {
    const t = this.template();
    return t ? statusOf(t) : { label: 'New', tone: 'draft' as const };
  });
  protected readonly dirty = computed(() => {
    const t = this.template();
    if (!t) return true;
    return (
      t.css !== this.css() ||
      t.name !== this.name() ||
      t.description !== this.description() ||
      !sameColors(t.colors ?? null, this.cardColors())
    );
  });
  protected readonly keyError = computed(() =>
    this.key() && !KEY.test(this.key())
      ? 'Lowercase letters, digits, - or _, starting with a letter.'
      : null,
  );
  protected readonly canSave = computed(
    () => !this.readOnly() && !!this.name().trim() && KEY.test(this.key()) && this.dirty(),
  );
  protected readonly canPublish = computed(() => {
    const t = this.template();
    return (
      !!t &&
      !t.built_in &&
      !this.dirty() &&
      !!t.check?.current &&
      t.check.passed &&
      (!t.published || t.changed_since_publish)
    );
  });

  /**
   * Why Publish is off, at the top by the button, so the admin knows what to do next. The check's
   * own result was only at the foot of the form (row 224). Empty when it can be published.
   */
  protected readonly publishNote = computed(() => {
    const t = this.template();
    if (this.readOnly()) return '';
    if (!t) return 'Save the draft, then check it, before you can publish.';
    if (this.dirty()) return 'Save your changes and check them again before you publish.';
    if (!t.check)
      return 'Press Check before you publish: it renders every layout and runs the checks.';
    if (!t.check.current) return 'The CSS changed since the last check. Press Check again.';
    // A failed check is shown once, as a warning with every problem (checkProblems, row 265).
    if (!t.check.passed) return '';
    if (t.published && !t.changed_since_publish) return 'Published. Nothing new to publish.';
    return '';
  });

  /**
   * The problems of the last check, when it failed (row 265): one warning that lists them all.
   * Before, a grey line said it can not be published while a green box said Checked.
   */
  protected readonly checkProblems = computed(() => {
    const t = this.template();
    return !this.readOnly() && t?.check?.current && !t.check.passed ? t.check.problems : [];
  });

  private readonly morePalettes = toSignal(
    inject(WizardApi)
      .palettes()
      .pipe(catchError(() => of([] as Palette[]))),
    { initialValue: [] as Palette[] },
  );
  /** Every palette of the app, as in the wizard, shown with their four colours (row 232). */
  protected readonly allPalettes = computed(() => this.morePalettes());
  /** The colours the preview is drawn in now: a preset, a palette, or the admin's own. */
  protected readonly colors = signal<string[]>([...PALETTES[0].colors]);
  protected readonly roles = ['Main', 'Second', 'Text', 'Background'];
  /** The palette saved with the template for its card, or null for SlideShift's. */
  protected readonly cardColors = signal<string[] | null>(null);
  /**
   * "Show its card in these colours", on by default: the card takes the colours on screen, and
   * follows them as other palettes are tried, until the admin turns it off.
   */
  protected readonly cardFollows = signal(true);
  protected readonly cardIsShown = computed(() => this.cardFollows());

  /** What the preview is asked for: the kind, the CSS and the colours as they are now. */
  private readonly previewKey = computed(() =>
    JSON.stringify([this.kind(), this.css(), this.colors()]),
  );
  /** The preview, made by the server from the CSS as it is now (nothing saved), with its key. */
  private readonly previewed = toSignal(
    toObservable(this.previewKey).pipe(
      distinctUntilChanged(),
      debounceTime(400),
      switchMap((key) => {
        const [kind, css, colors] = JSON.parse(key) as [TemplateKind, string, string[]];
        return this.api.adminPreview(kind, css, colors).pipe(
          map((pages): ExamplePage[] | 'failed' => pages),
          catchError(() => of('failed' as const)),
          map((pages) => ({ key, kind, pages })),
        );
      }),
    ),
  );
  /** The last pages made, and the kind they were made for. */
  private readonly shown = signal<{ kind: TemplateKind; pages: ExamplePage[] } | null>(null);
  /**
   * The pages to draw. Pages of the other kind are never drawn in this kind's layout: right after
   * switching between slides and lesson they flashed in the wrong frame until the new ones came.
   */
  protected readonly pages = computed(() => {
    const shown = this.shown();
    return shown && shown.kind === this.kind() ? shown.pages : [];
  });
  protected readonly previewFailed = computed(() => {
    const value = this.previewed();
    return value?.key === this.previewKey() && value.pages === 'failed';
  });
  /** The preview on screen is not of the CSS, kind and palette chosen now: a newer one is coming. */
  protected readonly previewLoading = computed(() => this.previewed()?.key !== this.previewKey());
  protected readonly widthPx = computed(() => WIDTHS[this.width()]);
  protected readonly studentUrl = computed(() => {
    const t = this.template();
    return t && !t.built_in && t.kind === 'lesson'
      ? this.api.draftPageUrl(t.id, this.colors())
      : null;
  });

  constructor() {
    effect(() => {
      const colors = this.colors();
      if (this.cardFollows()) {
        untracked(() => {
          if (!sameColors(this.cardColors(), colors)) this.cardColors.set([...colors]);
        });
      }
    });
    effect(() => {
      const value = this.previewed();
      if (value && Array.isArray(value.pages)) {
        const { kind, pages } = value;
        untracked(() => this.shown.set({ kind, pages }));
      }
    });
    if (this.routeId !== 'new') {
      this.api.adminGet(this.routeId).subscribe({
        next: (t) => {
          this.take(t);
          this.colors.set(openingColors(t));
        },
        error: (e: unknown) => this.loadError.set(toApiError(e).message),
      });
    } else {
      const copy = history.state?.copy as AdminTemplate | undefined;
      if (copy) {
        this.kind.set(copy.kind);
        this.name.set(`${copy.name} copy`);
        this.description.set(copy.description);
        this.css.set(copy.css);
        this.key.set(keyFromName(`${copy.key} copy`));
      }
    }
  }

  private take(t: AdminTemplate): void {
    this.template.set(t);
    this.kind.set(t.kind);
    this.key.set(t.key);
    this.name.set(t.name);
    this.description.set(t.description);
    this.css.set(t.css);
    this.cardColors.set(t.colors ?? null);
    // A template saved with the box off opens with it off; every other one has it on.
    this.cardFollows.set(!!t.colors);
  }

  protected useColors(colors: string[]): void {
    this.colors.set([...colors]);
  }

  /** One colour changed with its picker. */
  protected setColor(index: number, event: Event): void {
    const value = (event.target as HTMLInputElement).value.toLowerCase();
    this.colors.update((colors) => colors.map((c, i) => (i === index ? value : c)));
  }

  protected isShown(colors: string[]): boolean {
    return sameColors(colors, this.colors());
  }

  /** Save the colours on screen as the card's, or take them off (SlideShift's again). */
  protected setCardColors(on: boolean): void {
    this.cardFollows.set(on);
    this.cardColors.set(on ? [...this.colors()] : null);
  }

  protected setName(value: string): void {
    this.name.set(value);
    if (this.isNew() && !this.keyTouched) this.key.set(keyFromName(value));
  }

  protected setKey(value: string): void {
    this.keyTouched = true;
    this.key.set(value.trim().toLowerCase());
  }

  /** The other kind's draft, kept while a new template switches between slides and lesson. */
  private readonly drafts = new Map<TemplateKind, KindDraft>();

  /**
   * A slide template's CSS does not fit a lesson, so switching kind starts the other kind empty,
   * or with what it had before: each kind keeps its own draft until the template is saved.
   */
  protected setKind(kind: TemplateKind): void {
    if (!this.isNew() || kind === this.kind() || this.busy()) return;
    this.drafts.set(this.kind(), {
      key: this.key(),
      keyTouched: this.keyTouched,
      name: this.name(),
      description: this.description(),
      css: this.css(),
      idea: this.idea(),
      check: this.generatedCheck(),
      checkedCss: this.checkedCss(),
    });
    const draft = this.drafts.get(kind) ?? EMPTY_DRAFT;
    this.kind.set(kind);
    this.key.set(draft.key);
    this.keyTouched = draft.keyTouched;
    this.name.set(draft.name);
    this.description.set(draft.description);
    this.css.set(draft.css);
    this.idea.set(draft.idea);
    this.generatedCheck.set(draft.check);
    this.checkedCss.set(draft.checkedCss);
    this.error.set(null);
    this.notice.set(null);
  }

  private run(
    label: string,
    call: () => Observable<AdminTemplate>,
    done: string | ((t: AdminTemplate) => string | null),
  ): void {
    this.busy.set(label);
    this.error.set(null);
    this.notice.set(null);
    call().subscribe({
      next: (t) => {
        const fresh = this.isNew();
        this.take(t);
        this.busy.set(null);
        this.notice.set(typeof done === 'string' ? done : done(t));
        if (fresh) void this.router.navigate(['/admin/templates', t.id], { replaceUrl: true });
      },
      error: (e: unknown) => {
        this.busy.set(null);
        this.error.set(toApiError(e).message);
      },
    });
  }

  protected save(): void {
    const t = this.template();
    if (!t) {
      this.run(
        'Saving',
        () =>
          this.api.adminCreate({
            kind: this.kind(),
            key: this.key(),
            name: this.name().trim(),
            description: this.description().trim(),
            css: this.css(),
            colors: this.cardColors(),
          }),
        'Saved as a draft. Check it, then publish it.',
      );
      return;
    }
    this.run(
      'Saving',
      () =>
        this.api.adminUpdate(t.id, {
          name: this.name().trim(),
          description: this.description().trim(),
          css: this.css(),
          colors: this.cardColors(),
        }),
      t.published
        ? 'Saved. Lecturers keep the published version until you check and publish again.'
        : 'Saved as a draft.',
    );
  }

  protected check(): void {
    const t = this.template();
    if (!t) return;
    this.run(
      'Checking',
      () => this.api.adminCheck(t.id),
      // Only a clean check is a success; problems show in the warning instead.
      (checked) =>
        checked.check?.passed
          ? 'Checked: every layout in three palettes' +
            (t.kind === 'lesson' ? ', at three widths' : '') +
            '. No problems found.'
          : null,
    );
  }

  protected publish(on: boolean): void {
    const t = this.template();
    if (!t) return;
    this.run(
      on ? 'Publishing' : 'Withdrawing',
      () => this.api.adminPublish(t.id, on),
      on
        ? 'Published: lecturers can choose it now.'
        : 'Withdrawn. Courses that used it start with Classic; lectures already made keep their look.',
    );
  }

  /**
   * Generate with AI: with no idea the model writes one first, then the CSS. The result fills the
   * editor as unsaved changes, to look at, change, save, check and publish.
   */
  protected generate(): void {
    this.busy.set('Generating');
    this.error.set(null);
    this.notice.set(null);
    const fresh = this.isNew();
    this.api.adminGenerate(this.kind(), this.idea(), fresh ? '' : this.name()).subscribe({
      next: (made) => {
        this.busy.set(null);
        this.idea.set(made.idea);
        this.css.set(made.css);
        if (made.description) this.description.set(made.description);
        if (fresh) {
          this.name.set(made.name);
          if (!this.keyTouched) this.key.set(made.key);
        }
        this.generatedCheck.set(made.check);
        this.checkedCss.set(made.css);
        this.notice.set(
          made.check?.passed
            ? 'Written and checked. Look at it in every palette, then save it.'
            : 'Written, but it did not pass every check yet: see the list. Change the idea or the CSS and try again.',
        );
      },
      error: (e: unknown) => {
        this.busy.set(null);
        this.error.set(toApiError(e).message);
      },
    });
  }

  /**
   * The rules for making a template in any AI chat, saved as a Markdown file. Fetched with the
   * admin's sign in, so it is not a plain link (row 225).
   */
  protected downloadInstructions(): void {
    this.error.set(null);
    this.api.adminInstructions().subscribe({
      next: (text) => {
        const url = URL.createObjectURL(new Blob([text], { type: 'text/markdown' }));
        const link = document.createElement('a');
        link.href = url;
        link.download = 'slideshift-template-instructions.md';
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      },
      error: (e: unknown) => this.error.set(toApiError(e).message),
    });
  }

  protected copy(): void {
    const t = this.template();
    if (t) void this.router.navigate(['/admin/templates', 'new'], { state: { copy: t } });
  }

  protected remove(): void {
    const t = this.template();
    if (!t) return;
    const used = t.default_in.length
      ? ` ${t.default_in.length} course(s) start with it and will use Classic instead.`
      : '';
    this.dialog
      .open<boolean, ConfirmDialogData>(ConfirmDialog, {
        data: {
          title: `Delete ${t.name}?`,
          message: `The template is removed for everyone.${used} Lectures already made keep their look. This can not be undone.`,
          confirmLabel: 'Delete template',
          danger: true,
        },
        role: 'alertdialog',
        ariaLabel: 'Delete template',
      })
      .closed.pipe(
        filter((ok) => ok === true),
        switchMap(() => this.api.adminDelete(t.id)),
      )
      .subscribe({
        next: () => void this.router.navigate(['/admin/templates']),
        error: (e: unknown) => this.error.set(toApiError(e).message),
      });
  }
}
