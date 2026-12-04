import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { Dialog } from '@angular/cdk/dialog';
import { FormsModule } from '@angular/forms';

import {
  AiText,
  Check,
  CreativeInfo,
  EditorItem,
  Figure,
  FigurePlace,
  FigureSize,
  KIND_LABEL,
} from '../../core/models/editor.model';
import { Button } from '../../shared/ui/button/button';
import { Icon } from '../../shared/ui/icon/icon';
import { AiApprovals } from './ai-approvals';
import { ChangeHelpData, ChangeHelpDialog } from './change-help-dialog';
import { CreativeText } from './creative-text';
import { checkSummary, slidesText } from './editor-page';
import { FigureCards } from './figure-cards';

export const SCOPE_NAME = { screen: 'This screen', page: 'Whole lecture' } as const;

export type Tab = 'overview' | 'checks' | 'text' | 'figures';

/**
 * The right hand panel of the editor: Overview, Checks and Figures tabs, and "Change this
 * slide". It only shows data and reports the lecturer's request; the page does the calls.
 */
@Component({
  selector: 'ss-editor-inspector',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, Button, Icon, AiApprovals, CreativeText, FigureCards],
  templateUrl: './editor-inspector.html',
  styleUrl: './editor-inspector.css',
})
export class EditorInspector {
  readonly item = input<EditorItem | null>(null);
  readonly checks = input<Check[]>([]);
  readonly lesson = input(false);
  /** True while a call runs or a proposed change waits for a decision. */
  readonly locked = input(false);
  readonly figures = input<Figure[]>([]);
  /** The link to a picture of a figure by version key (FigureCards previews). */
  readonly thumbFor = input<((figure: string, key: string) => string) | null>(null);
  readonly aiTexts = input<AiText[]>([]);
  /** Creative slides: where the deck's text went, for the Text tab. Null for other modes. */
  readonly creative = input<CreativeInfo | null>(null);
  /** Every slide, for the Text tab's "Add to slide" and "Where your slides went". */
  readonly items = input<EditorItem[]>([]);
  readonly addLine = output<{ line: string; slide: number }>();
  readonly leaveLine = output<string>();
  readonly goTo = output<number>();
  readonly propose = output<string>();
  readonly approve = output<string>();
  readonly removeQuestion = output<string>();
  readonly revoke = output<string>();
  /** True: the lecturer compared a reworded screen and it is fine. False: takes that back. */
  readonly reviewed = output<boolean>();
  readonly chooseFigure = output<{ figure: string; key: string }>();
  readonly openFigure = output<string>();
  readonly openFigurePrompt = output<string>();
  /** Add a new AI picture to this slide or screen (row 248). */
  readonly addPicture = output<void>();
  /** Accept anyway, or take it back (row 261). page: a lecture check about the whole page. */
  readonly acceptCheck = output<{ check: string; page: boolean; accept: boolean }>();

  protected accept(check: Check, accept = true): void {
    this.acceptCheck.emit({ check: check.name, page: check.scope === 'page', accept });
  }
  /** Size or place of one picture, from its card (row 252). */
  readonly figureLook = output<{
    figure: string;
    look: { size: FigureSize } | { place: FigurePlace };
  }>();
  private readonly dialog = inject(Dialog);

  /** The info button beside Change this slide: what a change request can and can not do (row 249). */
  protected openHelp(): void {
    this.dialog.open<void, ChangeHelpData>(ChangeHelpDialog, {
      data: { noun: this.noun(), lesson: this.lesson() },
      ariaLabel: `What Change this ${this.noun()} can do`,
    });
  }
  /**
   * A slide or screen gets the Add an AI picture button when it has no AI picture place yet and
   * its layout shows pictures: not a cover, a quiz, or the title and Thank you screens.
   */
  protected readonly canAddPicture = computed(() => {
    const item = this.item();
    if (!item || ['title', 'quiz', 'thank-you'].includes(item.kind)) return false;
    if (['title', 'thank-you'].includes(item.key)) return false;
    // Only where there is no picture yet (row 279): a slide or screen that shows a figure changes
    // it in its card (New picture with AI), it does not get a second picture.
    return !item.figure_ids?.length && !this.figures().some((f) => f.slot);
  });
  readonly checkFigure = output<string>();
  readonly approveFigures = output<{ figure: string; key: string }[]>();

  readonly tab = signal<Tab>('overview');
  protected prompt = '';

  constructor() {
    // Another slide or screen opens at the top of the panel, not where the last one was scrolled to
    // (row 242).
    const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    let shown: string | undefined;
    effect(() => {
      const key = this.item()?.key;
      if (shown !== undefined && key !== shown) {
        host.scrollTop = 0;
        host.querySelectorAll('.inspector__body').forEach((body) => (body.scrollTop = 0));
      }
      shown = key;
    });
  }

  readonly pdfSlides = input(false);

  protected readonly noun = computed(() => (this.lesson() ? 'screen' : 'slide'));
  protected readonly needsAttention = computed(() =>
    this.checks().filter((c) => (c.status === 'warn' || c.status === 'fail') && !c.accepted),
  );
  /** Checks the lecturer accepted anyway (row 261), with Undo. */
  protected readonly acceptedChecks = computed(() => this.checks().filter((c) => c.accepted));
  /**
   * Figures shown on this screen or slide that the lecturer still has to look at: unchecked
   * diagrams and AI pictures to approve. The Figures tab also lists figures that are only on the
   * source slides (a quiz made from slides 8 to 30); those are shown elsewhere, so not counted here.
   */
  protected readonly figuresToLook = computed(() => {
    const shown = new Set(this.item()?.figure_ids ?? []);
    return this.figures().filter(
      (f) => shown.has(f.id) && (f.status === 'unverified' || f.status === 'waiting'),
    );
  });
  protected readonly figuresNote = computed(() => {
    const look = this.figuresToLook();
    const toCheck = look.filter((f) => f.status === 'unverified').length;
    const toApprove = look.length - toCheck;
    const parts: string[] = [];
    if (toCheck)
      parts.push(
        toCheck === 1
          ? 'A rebuilt diagram could not be checked. Compare it with the original.'
          : `${toCheck} rebuilt diagrams could not be checked. Compare them with the originals.`,
      );
    if (toApprove)
      parts.push(
        toApprove === 1
          ? 'An AI picture waits for your approval.'
          : `${toApprove} AI pictures wait for your approval.`,
      );
    return parts.join(' ');
  });
  /** Slide words the model reworded on this screen: shown as a card to review, like AI text. */
  protected readonly changedWords = computed(
    () => this.checks().find((c) => c.name === 'changed_words') ?? null,
  );
  /** The same, once the lecturer marked it as reviewed: a green card with Take back. */
  protected readonly reviewedWords = computed(
    () => this.checks().find((c) => c.name === 'changed_words_reviewed') ?? null,
  );
  /**
   * The Overview is about this screen (row 272): a lecture's whole-page checks are the same on every
   * screen, so they are counted apart and listed in Checks. Mixed in, a screen whose own checks all
   * passed showed "4 warnings" with Accept buttons, and looked unfinished after it passed.
   */
  protected readonly ownChecks = computed(() => this.checks().filter((c) => c.scope !== 'page'));
  protected readonly pageOpen = computed(() =>
    this.needsAttention().filter((c) => c.scope === 'page'),
  );
  /** The Overview's two checks of this screen to look at, without the reworded words (own card). */
  protected readonly wordingDifferences = computed(() =>
    this.pdfSlides()
      ? this.needsAttention().filter(
          (check) =>
            check.status === 'warn' && (check.name === 'added_text' || check.name === 'lost_text'),
        )
      : [],
  );
  protected readonly overviewChecks = computed(() =>
    this.needsAttention()
      .filter(
        (check) =>
          check.scope !== 'page' &&
          check.name !== 'changed_words' &&
          !this.wordingDifferences().includes(check),
      )
      .sort((a, b) => Number(b.status === 'fail') - Number(a.status === 'fail'))
      .slice(0, 2),
  );
  protected readonly passed = computed(() => this.checks().filter((c) => c.status === 'pass'));
  /** What a lecture's check looks at: this screen, or the whole page (row 240). */
  protected readonly scopeName = SCOPE_NAME;
  protected readonly kindLabel = (kind: string) => KIND_LABEL[kind] ?? kind;
  protected readonly slidesText = slidesText;
  protected readonly checkSummary = checkSummary;

  protected send(): void {
    const text = this.prompt.trim();
    if (text.length < 3 || this.locked()) return;
    this.propose.emit(text);
    this.prompt = '';
  }
}
