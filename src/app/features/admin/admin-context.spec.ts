import { EnvironmentInjector, createEnvironmentInjector } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Observable, Subject, of } from 'rxjs';

import { AdminApi } from '../../core/data/admin.api';
import { AdminContext, loadForMonth } from './admin-context';

/**
 * Regression: every admin tab started empty and filled in a moment later, so switching tabs
 * flickered (and Users said "No accounts yet" for a split second). A tab now shows what it
 * had last time at once and refreshes it quietly.
 */
describe('loadForMonth', () => {
  let replies: Subject<string>[];

  beforeEach(() => {
    replies = [];
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        AdminContext,
        { provide: AdminApi, useValue: { months: () => of({ months: [] }) } },
      ],
    });
  });

  /** One visit to a tab: its own injector, like the router gives each tab component. */
  function openTab(): { data: () => string | null; close: () => void } {
    const tab = createEnvironmentInjector([], TestBed.inject(EnvironmentInjector));
    const loaded = tab.runInContext(() =>
      loadForMonth<string>('costs', (): Observable<string> => {
        const reply = new Subject<string>();
        replies.push(reply);
        return reply;
      }),
    );
    TestBed.tick();
    return { data: loaded.data, close: () => tab.destroy() };
  }

  it('is empty on the first visit, then shows the reply', () => {
    const tab = openTab();
    expect(tab.data()).toBeNull();
    replies[0].next('first');
    expect(tab.data()).toBe('first');
  });

  it('shows the last data at once when the tab is opened again, then the fresh copy', () => {
    const first = openTab();
    replies[0].next('first');
    first.close();

    const again = openTab();
    expect(again.data()).toBe('first');
    replies[1].next('fresh');
    expect(again.data()).toBe('fresh');
  });

  it('keeps each month apart', () => {
    const context = TestBed.inject(AdminContext);
    const tab = openTab();
    replies[0].next('this month');

    context.month.set('2020-01');
    TestBed.tick();
    expect(tab.data()).toBe('this month'); // the old month stays while the new one loads
    replies[1].next('january');
    expect(tab.data()).toBe('january');
    tab.close();

    expect(openTab().data()).toBe('january');
  });
});
