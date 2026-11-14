import { Role } from './user.model';

/** Admin pages. Money arrives as strings ("7.40") so no float rounding happens in transit. */
export type Tone = 'ok' | 'warn' | 'error' | 'info';
export type ResultFilter = 'passed' | 'review' | 'failed' | 'stopped' | 'running';

export interface Months {
  current: string;
  months: string[];
}

export interface DayCost {
  day: string;
  lesson_usd: string;
  slides_usd: string;
  other_usd: string;
}

export interface KindCost {
  kind: string;
  label: string;
  cost_usd: string;
  share: number;
}

export interface LimitRow {
  user_id: string;
  full_name: string;
  spent_usd: string;
  limit_usd: string;
}

export interface Costs {
  month: string;
  spend_usd: string;
  lecturers: number;
  runs: number;
  slide_runs: number;
  lesson_runs: number;
  slides_total: number;
  slides_passed: number;
  cost_per_passed_slide_usd: string | null;
  per_day: DayCost[];
  by_kind: KindCost[];
  closest: LimitRow[];
}

export interface ErrorKind {
  kind: string;
  label: string;
  group: string;
  count: number;
  last_seen: string | null;
  action: string;
}

export interface AutoFix {
  kind: string;
  label: string;
  count: number;
  why: string;
}

export interface Errors {
  month: string;
  failed_calls: number;
  unusable_replies: number;
  repair_needed: number;
  repair_fixed: number;
  runs_failed: number;
  runs_total: number;
  kinds: ErrorKind[];
  auto_fixes: AutoFix[];
}

export interface Result {
  label: string;
  tone: Tone;
}

export interface RunRow {
  id: string;
  short_id: string;
  project_id: string;
  project_title: string;
  owner_id: string;
  owner_name: string;
  mode: 'slides' | 'lesson';
  model: string;
  model_label: string;
  status: 'queued' | 'running' | 'done' | 'failed' | 'cancelled';
  result: Result;
  cost_usd: string;
  seconds: number | null;
  created_at: string;
}

export interface Option {
  id: string;
  label: string;
}

export interface RunPage {
  items: RunRow[];
  total: number;
  page: number;
  page_size: number;
  lecturers: Option[];
  models: Option[];
}

export interface RunFilters {
  q?: string;
  result?: ResultFilter | '';
  mode?: 'slides' | 'lesson' | '';
  owner?: string;
  model?: string;
  page?: number;
}

export interface TimeSegment {
  key: string;
  label: string;
  seconds: number;
}

export interface Attempt {
  step: string;
  part: string;
  input_tokens: number;
  output_tokens: number;
  seconds: number;
  result: Result;
}

export interface RunDetail extends RunRow {
  owner_email: string;
  error: string;
  input_tokens: number;
  output_tokens: number;
  calls: number;
  calls_note: string;
  time_total: number | null;
  time: TimeSegment[];
  attempts: Attempt[];
  has_file: boolean;
}

export interface AdminUser {
  id: string;
  full_name: string;
  email: string;
  role: Role;
  courses: string[];
  spent_usd: string;
  limit_usd: string;
  own_limit: boolean;
  limit_reached: boolean;
  pipeline_model: string | null;
}

export interface AdminUserPage {
  items: AdminUser[];
  total: number;
  page: number;
  page_size: number;
}

/** Only the fields sent change. null puts the lecturer back on the default. */
export interface AdminUserUpdate {
  pipeline_model?: string | null;
  monthly_limit_usd?: string | null;
  role?: Role;
}

export interface ModelOption {
  id: string;
  label: string;
  input_price: number | null;
  output_price: number | null;
  price_per_image: number | null;
  note: string;
  recommended: boolean;
  /** False: offered by the provider but without a price yet, so it can not be chosen. */
  available: boolean;
}

export interface ModelSettings {
  provider: string;
  image_provider: string;
  /** When Gemini's model list was read; null when the saved list is shown. */
  listed_at: string | null;
  list_error: string | null;
  models: ModelOption[];
  image_models: ModelOption[];
  pipeline_model: string;
  image_model: string;
  monthly_limit_usd: string;
  users_with_own_model: number;
  users_with_own_limit: number;
}

export interface ModelSettingsUpdate {
  pipeline_model: string;
  image_model: string;
  monthly_limit_usd: string;
}
