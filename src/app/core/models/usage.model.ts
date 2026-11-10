/** Money arrives as strings ("7.40") so no float rounding happens in transit. */
export interface UsageSummary {
  spent_usd: string;
  limit_usd: string;
  resets_on: string;
  limit_reached: boolean;
}
