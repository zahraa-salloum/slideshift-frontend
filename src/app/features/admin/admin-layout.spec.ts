import { ChangeDetectionStrategy, Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';

import { AdminContext } from './admin-context';
import { AdminLayout } from './admin-layout';

@Component({ selector: 'ss-tab', template: 'tab', changeDetection: ChangeDetectionStrategy.OnPush })
class Tab {}

@Component({
  selector: 'ss-home',
  template: 'home',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class Home {}

/**
 * Regression: clicking the Admin link (a navigation from another page) crashed the layout
 * while the router was still creating it, and the screen stayed empty. Opening the address
 * directly worked, so only a navigation from inside the app shows it.
 */
describe('AdminLayout', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([
          { path: '', component: Home },
          {
            path: 'admin',
            providers: [AdminContext],
            component: AdminLayout,
            children: [
              { path: '', pathMatch: 'full', redirectTo: 'costs' },
              { path: 'costs', component: Tab, data: { description: 'Costs text' } },
              {
                path: 'models',
                component: Tab,
                data: { description: 'Models text', monthly: false },
              },
            ],
          },
        ]),
      ],
    });
  });

  it('opens from a link on another page and shows the tab description', async () => {
    const harness = await RouterTestingHarness.create('/');
    await harness.navigateByUrl('/admin');
    TestBed.inject(HttpTestingController).match(() => true);
    harness.detectChanges();
    const page = harness.routeNativeElement as HTMLElement | null;
    const root = harness.fixture.nativeElement as HTMLElement;
    expect(page).not.toBeNull();
    expect(root.textContent).toContain('Costs text');
    expect(root.querySelector('ss-dropdown')).not.toBeNull();

    await harness.navigateByUrl('/admin/models');
    harness.detectChanges();
    expect(root.textContent).toContain('Models text');
    // The Models tab is not about one month.
    expect(root.querySelector('ss-dropdown')).toBeNull();
  });
});
