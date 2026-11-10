import { ProjectMode } from './project.model';

export type ItemState = 'pass' | 'review' | 'fail';
export type CheckStatus = 'pass' | 'warn' | 'fail' | 'skipped';

export interface Check {
  name: string;
  label: string;
  status: CheckStatus;
  summary: string;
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
  checks: Check[];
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
