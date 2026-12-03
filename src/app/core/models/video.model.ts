/** Video mode: the narrated, animated video of each chapter of a project. */

export type VideoChapterState = 'waiting' | 'working' | 'pass' | 'review' | 'fail';

export interface VideoCheck {
  name: string;
  label: string;
  status: 'pass' | 'warn' | 'fail' | 'skipped' | string;
  summary: string;
  findings: string[];
}

/** An explanation the model wrote in its own words. Shown in the video as AI added. */
export interface VideoAiText {
  id: string;
  beat: number;
  text: string;
  approved: boolean;
}

export interface VideoBeat {
  section: number;
  say: string;
  explain: string;
  seconds: number | null;
  scene?: { title: string; claim_ids: string[] } | null;
  visual_edit?: VisualEdit | null;
}

export interface VideoChapter {
  number: number;
  title: string;
  first: number;
  last: number;
  state: VideoChapterState;
  note: string;
  seconds: number | null;
  has_mp4: boolean;
  has_player: boolean;
  checks: VideoCheck[];
  ai_texts: VideoAiText[];
  script: VideoBeat[];
}

export interface VideoProject {
  project_id: string;
  title: string;
  chapters: VideoChapter[];
  /** Opens the player and files for 30 minutes: an iframe or a link can not send the login. */
  page_token: string;
}

export type VideoFile = 'html' | 'mp4' | 'srt';

export type VideoReview = 'PENDING' | 'APPROVED' | 'REJECTED' | 'DEFERRED';
export type VideoExport = 'draft' | 'reviewed' | 'verified';
export type VideoRevisionAction =
  'narration' | 'prompt' | 'source_visual' | 'visual' | 'visual_prompt' | 'restore_claim';
export interface VisualEdit {
  title: string;
  figure: string;
  size: 'standard' | 'large' | 'wide';
  placement: 'left' | 'center' | 'right';
  animation: 'fade' | 'slide' | 'zoom' | 'scattering';
  reveal: number;
  hold: number;
  equation: string;
  accent: 'task' | 'whole' | 'chalk';
}
export interface StudioSceneOptions {
  scattering?: boolean;
  figures: { id: string; page: number; label: string }[];
  equations: string[];
}
export interface StudioSceneComparison {
  narration: string;
  title: string;
  seconds: number | null;
  visual: VisualEdit | null;
  claims: string[];
}
export interface VideoClaim {
  id: string;
  statement: string;
  beats: number[];
  related_beats?: number[];
  evidence: 'SOURCE_SUPPORTED' | 'UNVERIFIED' | 'CONTRADICTED';
  review: VideoReview;
  reason: string;
  sources: { ref: string; page: number; text: string }[];
}
export interface VideoRevision {
  id: string;
  parent: string;
  beat: number;
  action: VideoRevisionAction;
  created: string;
  status: 'draft' | 'accepted' | 'rejected';
  before: StudioSceneComparison;
  after: StudioSceneComparison;
  stage: string;
}
export interface VideoStudio {
  active: string;
  history: VideoRevision[];
  claims: VideoClaim[];
  scene_options: StudioSceneOptions[];
  can_revise: boolean;
  can_prompt: boolean;
  locked: number[];
  exports: Record<VideoExport, boolean>;
}
