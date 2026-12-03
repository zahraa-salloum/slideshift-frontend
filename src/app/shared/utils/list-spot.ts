import { afterNextRender, Injector } from '@angular/core';

/**
 * Where a list was when one of its rows was opened, so coming back puts that row where it stood,
 * not the top of the list (rows 323 and 325). Kept for the session, by list.
 *
 * A row carries `data-spot` with its key. The list calls `rememberSpot` when a row is opened and,
 * once its rows are drawn again, `restoreSpot`. The page that was opened links back with `spotUrl`,
 * which keeps the list's filters and page.
 */
export interface ListSpot {
  /** The list's address with its filters and page: "/admin/runs?mode=lesson&page=2". */
  url: string;
  /** The opened row, and how far its top was from the top of the window. */
  key: string;
  top: number;
  /** How many rows the list showed, for a list that shows more on scrolling. */
  shown?: number;
  /** Which list was left last, when two lists hold the same row (favourites and its kind's list). */
  at: number;
}

const SPOTS = new Map<string, ListSpot>();
let opened = 0;

/** Opening a row: its list, the list's address, the row and where it stands. */
export function rememberSpot(
  list: string,
  url: string,
  key: string,
  event: Event,
  shown?: number,
): void {
  const row = (event.currentTarget as HTMLElement | null)?.closest('[data-spot]');
  SPOTS.set(list, { url, key, top: row?.getBoundingClientRect().top ?? 0, shown, at: ++opened });
}

/** The spot kept for a list, if any, still kept. */
export function peekSpot(list: string): ListSpot | undefined {
  return SPOTS.get(list);
}

/** Back from a row: the list's address with its filters, when the row was opened from it. */
export function spotUrl(list: string, key: string, fallback: string): string {
  const spot = SPOTS.get(list);
  return spot && spot.key === key ? spot.url : fallback;
}

/** The list a row was last opened from, of several lists that hold it. */
export function latestSpot(key: string): ListSpot | undefined {
  return [...SPOTS.values()].filter((spot) => spot.key === key).sort((a, b) => b.at - a.at)[0];
}

/** Once the list is drawn: put the row where it stood, and forget the spot. */
export function restoreSpot(list: string, injector: Injector): void {
  const spot = SPOTS.get(list);
  if (!spot) return;
  afterNextRender(
    () => {
      SPOTS.delete(list);
      const row = document.querySelector(`[data-spot="${CSS.escape(spot.key)}"]`);
      if (row)
        window.scrollTo({ top: row.getBoundingClientRect().top + window.scrollY - spot.top });
    },
    { injector },
  );
}

/** For specs. */
export function forgetSpots(): void {
  SPOTS.clear();
}
