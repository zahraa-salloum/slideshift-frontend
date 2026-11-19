import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { Project } from '../../../core/models/project.model';
import { ProjectCard } from './project-card';

const PROJECT: Project = {
  id: 'p1',
  title: 'Chapter 1',
  mode: 'slides',
  status: 'ready',
  course: { id: 'c1', code: 'CENG415' },
  slide_count: 12,
  review_count: 0,
  failed_count: 0,
  created_at: '2026-11-16T10:00:00Z',
  updated_at: '2026-11-16T11:00:00Z',
};

function render(project: Project) {
  TestBed.configureTestingModule({ providers: [provideRouter([])] });
  const fixture = TestBed.createComponent(ProjectCard);
  fixture.componentRef.setInput('project', project);
  fixture.detectChanges();
  return fixture;
}

describe('ProjectCard', () => {
  it('shows the first slide with the previews token, and the icon when it fails', () => {
    const fixture = render({ ...PROJECT, preview_token: 'tok' });
    const host = fixture.nativeElement as HTMLElement;
    const img = host.querySelector<HTMLImageElement>('.thumb img');
    expect(img?.getAttribute('src')).toContain('/projects/p1/preview?token=tok&v=');
    img?.dispatchEvent(new Event('error'));
    fixture.detectChanges();
    expect(host.querySelector('.thumb img')).toBeNull();
    expect(host.querySelector('.thumb ss-icon')).not.toBeNull();
  });

  it('shows the icon while the project is being made', () => {
    const fixture = render({ ...PROJECT, status: 'processing', preview_token: null });
    const host = fixture.nativeElement as HTMLElement;
    expect(host.querySelector('.thumb img')).toBeNull();
    expect(host.querySelector('.thumb ss-icon')).not.toBeNull();
  });

  it('opens the progress page of a project still being made, and the editor otherwise', () => {
    // Row 212: the card opened the editor, which flashed before it moved to the progress page.
    const link = (project: Project) =>
      (render(project).nativeElement as HTMLElement)
        .querySelector('a.stretched')
        ?.getAttribute('href');
    expect(link({ ...PROJECT, status: 'processing' })).toBe('/projects/p1/progress');
    TestBed.resetTestingModule();
    expect(link(PROJECT)).toBe('/projects/p1');
  });
});
