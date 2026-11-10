import { TestBed } from '@angular/core/testing';

import { StatusBadge } from './status-badge';

describe('StatusBadge', () => {
  it('always shows a word and an icon, never colour alone', async () => {
    const fixture = TestBed.createComponent(StatusBadge);
    fixture.componentRef.setInput('status', 'failed');
    fixture.componentRef.setInput('label', '2 slides failed');
    await fixture.whenStable();
    const el: HTMLElement = fixture.nativeElement;
    expect(el.textContent?.trim()).toBe('2 slides failed');
    expect(el.querySelector('svg')).not.toBeNull();
  });
});
