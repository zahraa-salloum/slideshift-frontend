import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormControl, ReactiveFormsModule } from '@angular/forms';

import { Dropdown, DropdownOption } from './dropdown';

const OPTIONS: DropdownOption[] = [
  { value: '', label: 'All modes' },
  { value: 'slides', label: 'Slides' },
  { value: 'lesson', label: 'Interactive lecture', hint: 'Phones too' },
];

@Component({
  imports: [Dropdown, ReactiveFormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ss-dropdown
      label="Mode"
      [options]="options"
      [value]="value()"
      (valueChange)="changes.push($event); value.set($event)"
    />
    <ss-dropdown label="Term" [options]="options" [formControl]="term" />
  `,
})
class Host {
  readonly options = OPTIONS;
  readonly value = signal('');
  readonly changes: string[] = [];
  readonly term = new FormControl('slides', { nonNullable: true });
}

async function setUp() {
  const fixture = TestBed.createComponent(Host);
  fixture.detectChanges();
  await fixture.whenStable();
  const buttons = [...(fixture.nativeElement as HTMLElement).querySelectorAll('button')];
  return { fixture, host: fixture.componentInstance, buttons };
}

function list(): HTMLElement | null {
  return document.querySelector('.ss-dropdown-list');
}

function option(text: string): HTMLElement {
  const found = [...document.querySelectorAll<HTMLElement>('.ss-dropdown-list [role=option]')].find(
    (o) => o.textContent?.includes(text),
  );
  if (!found) throw new Error(`no option ${text}`);
  return found;
}

describe('Dropdown', () => {
  afterEach(() => list()?.closest('.cdk-overlay-container')?.replaceChildren());

  it('names the button with its label and choice, and opens a listbox', async () => {
    const { fixture, buttons } = await setUp();
    const button = buttons[0];
    expect(button.getAttribute('aria-label')).toBe('Mode: All modes');
    expect(button.getAttribute('aria-haspopup')).toBe('listbox');
    expect(button.getAttribute('aria-expanded')).toBe('false');

    button.click();
    fixture.detectChanges();
    expect(button.getAttribute('aria-expanded')).toBe('true');
    expect(list()?.getAttribute('role')).toBe('listbox');
    expect(list()?.getAttribute('aria-label')).toBe('Mode');
    expect(option('All modes').getAttribute('aria-selected')).toBe('true');
    expect(option('Interactive lecture').textContent).toContain('Phones too');
  });

  it('reports a new choice and closes', async () => {
    const { fixture, host, buttons } = await setUp();
    buttons[0].click();
    fixture.detectChanges();
    option('Slides').click();
    fixture.detectChanges();
    expect(host.changes).toEqual(['slides']);
    expect(list()).toBeNull();
    expect(buttons[0].getAttribute('aria-label')).toBe('Mode: Slides');
  });

  it('closes when the chosen item is chosen again, without a change', async () => {
    // Regression: the listbox un-chooses an item clicked twice and said nothing, so the
    // list stayed open.
    const { fixture, host, buttons } = await setUp();
    buttons[0].click();
    fixture.detectChanges();
    option('All modes').click();
    fixture.detectChanges();
    expect(host.changes).toEqual([]);
    expect(list()).toBeNull();
    expect(buttons[0].getAttribute('aria-label')).toBe('Mode: All modes');
  });

  it('works as a form control', async () => {
    const { fixture, host, buttons } = await setUp();
    const term = buttons[1];
    expect(term.getAttribute('aria-label')).toBe('Term: Slides');

    term.click();
    fixture.detectChanges();
    option('Interactive lecture').click();
    fixture.detectChanges();
    expect(host.term.value).toBe('lesson');

    host.term.disable();
    fixture.detectChanges();
    expect(term.disabled).toBe(true);
  });
});
