import { backTo } from '../../features/templates/template-preview';
import { forgetSpots, latestSpot, peekSpot, rememberSpot, spotUrl } from './list-spot';

/** A click on the link inside a row that carries data-spot, `top` px down the window. */
function click(key: string, top: number): Event {
  const row = document.createElement('li');
  row.setAttribute('data-spot', key);
  row.getBoundingClientRect = () => ({ top }) as DOMRect;
  const link = document.createElement('a');
  row.appendChild(link);
  return { currentTarget: link } as unknown as Event;
}

describe('list spots', () => {
  afterEach(() => forgetSpots());

  // Row 325: the run's breadcrumb went back to /admin/runs, without the filters and page it came from.
  it('keeps the list address with its filters, and where the opened row stood', () => {
    rememberSpot(
      'admin-runs',
      '/admin/runs?mode=lesson&page=2',
      'ebef491c1433',
      click('ebef491c1433', 320),
    );
    expect(peekSpot('admin-runs')).toEqual(
      expect.objectContaining({
        key: 'ebef491c1433',
        top: 320,
        url: '/admin/runs?mode=lesson&page=2',
      }),
    );
    expect(spotUrl('admin-runs', 'ebef491c1433', '/admin/runs')).toBe(
      '/admin/runs?mode=lesson&page=2',
    );
    expect(spotUrl('admin-runs', 'another', '/admin/runs')).toBe('/admin/runs');
  });

  // Row 323: closing a preview went to the top of the slide or lesson list, even from favourites.
  it('closes a template preview to the list it was opened from', () => {
    rememberSpot(
      'slides',
      '/templates/slides',
      'lesson/field-notes',
      click('lesson/field-notes', 0),
    );
    rememberSpot(
      'favorites',
      '/templates/favorites',
      'lesson/field-notes',
      click('lesson/field-notes', 240),
      12,
    );
    expect(latestSpot('lesson/field-notes')?.url).toBe('/templates/favorites');
    expect(backTo('lesson', 'field-notes')).toBe('/templates/favorites');
    expect(backTo('slides', 'classic')).toBe('/templates/slides');
  });
});
