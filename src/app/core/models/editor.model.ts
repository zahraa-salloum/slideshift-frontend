import { ProjectMode } from './project.model';

export type ItemState = 'pass' | 'review' | 'fail';
export type CheckStatus = 'pass' | 'warn' | 'fail' | 'skipped';

export interface Check {
  name: string;
  label: string;
  status: CheckStatus;
  summary: string;
}

export type FigureStatus =
  'picture' | 'verified' | 'unverified' | 'checked' | 'edited' | 'ai_image';

export interface FigureVersion {
  /** "original", "diagram" or "image:<name>" */
  key: string;
  label: string;
  on_page: boolean;
}

export interface ChartData {
  kind: string;
  categories: string[];
  series: { name: string; values: (number | null)[] }[];
}

export interface Figure {
  id: string;
  slide: number;
  kind: string;
  status: FigureStatus;
  versions: FigureVersion[];
  can_new_picture: boolean;
  chart: ChartData | null;
}

/** Text the model wrote itself: a heading, a card title, or a labelled note or quiz question. */
export interface AiText {
  id: string;
  kind: 'heading' | 'label' | 'ai';
  text: string;
  item_key: string | null;
  approved: boolean;
}

/** A slide (Slides mode) or a screen, one section of the page (Interactive lecture). */
export interface EditorItem {
  key: string;
  number: number;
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
  /** A picture of the new slide exists (Slides mode); changes after an edit. Empty: none. */
  picture?: string;
}

export interface PatchPreview {
  prompt: string;
  target: string;
  status: 'pass' | 'fail';
  checks: Check[];
  source_slides: number[];
  has_after: boolean;
}

export interface EditorState {
  project_id: string;
  mode: ProjectMode;
  run_status: string;
  items: EditorItem[];
  page_checks: Check[];
  can_undo: boolean;
  edit_count: number;
  patch: PatchPreview | null;
  figures: Figure[];
  ai_texts: AiText[];
  /** Short lived token that opens this project's generated pages in the sandboxed iframe. */
  page_token: string;
}

export type DownloadKind = 'pdf' | 'pptx' | 'html' | 'slide_pdf';

/** Layout and component names as people read them. */
export const KIND_LABEL: Record<string, string> = {
  title: 'Title',
  bullets: 'Bullets',
  steps: 'Steps',
  two_column: 'Two column',
  table: 'Table',
  callout: 'Callout',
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
  bar_chart: 'Bar chart',
  line_chart: 'Line chart',
  equation: 'Equations',
  flow: 'Flow',
  function_plot: 'Function plot',
};

export const AI_TEXT_LABEL: Record<AiText['kind'], string> = {
  heading: 'AI written heading',
  label: 'AI written card title',
  ai: 'AI written text',
};
