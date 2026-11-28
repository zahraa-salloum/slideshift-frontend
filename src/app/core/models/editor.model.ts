import { ProjectMode } from './project.model';

export type ItemState = 'pass' | 'review' | 'fail';
export type CheckStatus = 'pass' | 'warn' | 'fail' | 'skipped';

export interface Check {
  name: string;
  label: string;
  status: CheckStatus;
  summary: string;
  /** In a lecture: about this screen, or about the whole page (row 240). Set by the editor. */
  scope?: 'screen' | 'page';
  /** Accept anyway (row 261): the lecturer accepted what it found; the slide is not held by it. */
  accepted?: boolean;
}

/** waiting: AI pictures made by the run wait for the lecturer; the page shows the original. */
export type FigureStatus =
  | 'picture'
  | 'verified'
  | 'unverified'
  | 'checked'
  | 'edited'
  | 'ai_image'
  | 'waiting'
  /** The diagram could not be made, so the original is shown until the lecturer looks at it. */
  | 'fallback';

export interface FigureVersion {
  /** "original", "diagram" or "image:<name>" */
  key: string;
  label: string;
  on_page: boolean;
  /** Cut from the original slide by the lecturer, not an AI picture. */
  cut?: boolean;
  /** A looping GIF made by code from one picture of the figure (Animate). */
  animated?: boolean;
  /** Explain with an animation: a new explanation of the slide, planned by the model, drawn by code. */
  explained?: boolean;
}

export interface ChartData {
  kind: string;
  categories: string[];
  series: { name: string; values: (number | null)[] }[];
}

export interface Figure {
  id: string;
  slide: number;
  source_slide?: number | null;
  kind: string;
  status: FigureStatus;
  /** The prompt a new picture of this figure starts from, empty when none was made. */
  prompt?: string;
  versions: FigureVersion[];
  can_new_picture: boolean;
  /** The figure can be cut again from its original slide. */
  can_cut?: boolean;
  /** Animate: a looping GIF made by code from the original or a new picture. */
  can_animate?: boolean;
  can_redraw?: boolean;
  redraw_note?: string;
  chart: ChartData | null;
  /** The rebuilt diagram is too tall for a slide or a lecture screen, so the page shows the picture. */
  too_tall?: boolean;
  /** The course colours in words ("teal and blue"), for the "Slide colours" picture style. */
  colors?: string;
  /** The crop kept of each picture, by version key, as [left, top, right, bottom] shares. */
  crops?: Record<string, number[]>;
  /** The versions whose flat background is removed. */
  backgrounds?: string[];
  /** Creative slides: the place for an AI picture on a new slide. Its "original" is no picture. */
  slot?: boolean;
  /** How big the picture is on the page (row 248). */
  size?: FigureSize;
  /** Where the slide's pictures go; auto lets code vary it from slide to slide. */
  place?: FigurePlace;
  /** Where the picture is on its slide now, as built: what Auto chose (row 252). */
  shown_place?: '' | 'right' | 'left' | 'below';
}

export type FigureSize = 'small' | 'medium' | 'large';
export type FigurePlace = 'auto' | 'right' | 'left' | 'below';

/** Creative slides: a line of an old slide this new slide was written from, and where it is now. */
export interface SourceLine {
  /** "13.2": the second line of old slide 13. */
  id: string;
  /** The old slide. */
  slide: number;
  text: string;
  /** The new slide it is on, null when it is on no slide. */
  where: number | null;
  /** On no slide, and not decided yet. */
  open: boolean;
}

export interface LeftOutLine {
  id: string;
  slide: number;
  text: string;
  /** The new slide it fits best. */
  suggested: number | null;
}

/** Creative slides for the whole deck: the text kept, lines on no slide, where each old slide went. */
export interface CreativeInfo {
  lines: number;
  kept: number;
  left_out: LeftOutLine[];
  moves: { slide: number; to: number[] }[];
  pictures_allowed: number;
  pictures_made: number;
  theme: string;
  theme_text: string;
  plan_fallback: boolean;
}

/** Write it for me: a first prompt for a new picture, written by the text model, to edit. */
export interface PictureDraft {
  prompt: string;
  labels: string[];
  /** The labels were checked against the text printed in the figure on the slide. */
  from_slide: boolean;
}

/** Text the model wrote itself: a heading, a card title, or a labelled note or quiz question. */
export interface AiText {
  id: string;
  kind: 'heading' | 'label' | 'ai' | 'question';
  /** A quiz question copied from the slides: only Remove question, nothing to approve (row 278). */
  from_slides?: boolean;
  text: string;
  item_key: string | null;
  approved: boolean;
}

/** A slide (Slides mode) or a screen, one section of the page (Interactive lecture). */
/** One text of a slide or screen that the lecturer can change (Edit text). */
export interface TextField {
  /** Where it is, such as "items.1.text". */
  path: string;
  /** "Step 2", "Row 3, column 2" */
  label: string;
  value: string;
  /** The text before the lecturer first changed it, or null. */
  was: string | null;
}

/** Would the page still fit with the new words? Nothing is saved. */
export interface TextFit {
  fits: boolean;
  shrunk: boolean;
  summary: string;
}

export interface EditorItem {
  key: string;
  number: number;
  /** Lecture as slides: the screens this section is shown on, as the student counts them. */
  screens?: number[];
  title: string;
  kind: string;
  source_slides: number[];
  state: ItemState;
  reason: string;
  deleted: boolean;
  edited: boolean;
  figures: number;
  figure_ids: string[];
  unapproved_ai_text: number;
  checks: Check[];
  /** Every text of the slide or screen, in reading order. */
  texts?: TextField[];
  /** A picture of the new slide exists (Slides mode); changes after an edit. Empty: none. */
  picture?: string;
  /** Creative slides: the lines of the old slides this new slide was written from. */
  sources?: SourceLine[];
}

export interface PatchPreview {
  prompt: string;
  target: string;
  status: 'pass' | 'fail';
  checks: Check[];
  source_slides: number[];
  has_after: boolean;
}

export interface SlideLookSuggestion {
  template_id: string;
  template_name: string;
  font: string;
  colors: string[];
  reason: string;
}

export interface EditorState {
  project_id: string;
  mode: ProjectMode;
  run_status: string;
  items: EditorItem[];
  /** Slides, or the screens a student moves through (title screen and split parts included). */
  screen_count?: number;
  page_checks: Check[];
  can_undo: boolean;
  edit_count: number;
  patch: PatchPreview | null;
  figures: Figure[];
  ai_texts: AiText[];
  /** A lecture's title screen: its title and subtitle, to edit (row 276). */
  title_texts?: TextField[];
  /** Short lived token that opens this project's generated pages in the sandboxed iframe. */
  page_token: string;
  /** Creative slides only. */
  creative?: CreativeInfo | null;
  suggested_look?: SlideLookSuggestion | null;
  /** Slides that end with a code-drawn Thank you slide (page "thank-you"). */
  thank_you?: boolean;
}

export type DownloadKind = 'pdf' | 'pptx' | 'pptx_template' | 'html' | 'slide_pdf';

/** Layout and component names as people read them. */
export const KIND_LABEL: Record<string, string> = {
  title: 'Title',
  bullets: 'Bullets',
  steps: 'Steps',
  two_column: 'Two column',
  table: 'Table',
  callout: 'Callout',
  key_point: 'Key point',
  figure: 'Figure',
  quiz: 'Quiz',
  text: 'Text',
  key_points: 'Key points',
  reveal: 'Reveal',
  cards: 'Cards',
  flip_cards: 'Flip cards',
  tabs: 'Tabs',
  compare: 'Compare',
  quote: 'Quote',
};

export const FIGURE_KIND_LABEL: Record<string, string> = {
  picture: 'Picture',
  photo: 'Photo',
  drawing: 'Drawing',
  bar_chart: 'Bar chart',
  line_chart: 'Line chart',
  equation: 'Equations',
  flow: 'Flow',
  function_plot: 'Function plot',
  code: 'Code',
};

export const AI_TEXT_LABEL: Record<AiText['kind'], string> = {
  heading: 'AI written heading',
  label: 'AI written card title',
  ai: 'AI written text',
  // A quiz question with its options and explanation, as one card (row 278)
  question: 'AI written quiz question',
};
