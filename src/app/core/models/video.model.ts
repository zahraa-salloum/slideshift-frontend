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
export type VideoRevisionAction = 'narration' | 'prompt' | 'source_visual';
export interface VideoClaim {
  id: string;
  statement: string;
  beats: number[];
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
  status: 'draft' | 'accepted';
}
export interface VideoStudio {
  active: string;
  history: VideoRevision[];
  claims: VideoClaim[];
  can_revise: boolean;
  can_prompt: boolean;
  locked: number[];
  exports: Record<VideoExport, boolean>;
}
