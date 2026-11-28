/** Money arrives as strings ("7.40") so no float rounding happens in transit. */
export interface UsageSummary {
  spent_usd: string;
  limit_usd: string;
  resets_on: string;
  limit_reached: boolean;
}

export interface DaySpend {
  day: string;
  cost_usd: string;
}

export interface ProjectSpend {
  /** null for spend on projects that were deleted since. */
  project_id: string | null;
  title: string;
  course_code: string;
  mode: 'slides' | 'pdf_slides' | 'lesson' | 'creative' | 'video' | null;
  runs: number;
  cost_usd: string;
}

/** The Usage and plan page. */
export interface UsageDetails {
  summary: UsageSummary;
  month_start: string;
  runs: number;
  slides_converted: number;
  figures_read: number;
  average_per_run_usd: string;
  per_day: DaySpend[];
  per_project: ProjectSpend[];
}
