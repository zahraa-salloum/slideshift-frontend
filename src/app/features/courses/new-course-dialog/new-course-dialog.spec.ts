import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { provideHttpClient } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';

import { WorkspaceStore } from '../../../core/data/workspace.store';
import { Course } from '../../../core/models/course.model';
import { NewCourseDialog, currentTerm, splitTerm, upcomingYears } from './new-course-dialog';

describe('course term and year', () => {
  it('starts at the term of today', () => {
    expect(currentTerm(new Date(2026, 10, 10))).toBe('Fall');
    expect(currentTerm(new Date(2027, 1, 1))).toBe('Spring');
    expect(currentTerm(new Date(2027, 6, 1))).toBe('Summer');
  });

  it('offers this year and the next five', () => {
    expect(upcomingYears(new Date(2026, 10, 10))).toEqual([2026, 2027, 2028, 2029, 2030, 2031]);
  });
});

describe('Edit course (row 256)', () => {
  it('reads a saved term back into its term and year', () => {
    expect(splitTerm('Spring 2025')).toEqual({ term: 'Spring', year: '2025' });
    expect(splitTerm('').term).toBe(currentTerm());
  });

  it('opens on the course and saves its new code, name, term and year', () => {
    const course = {
      id: 'c1',
      code: 'CENG400',
      name: 'Computer Organization',
      term: 'Spring 2025',
    } as Course;
    const updateCourse = vi.fn().mockReturnValue(of(course));
    const close = vi.fn();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideRouter([]),
        { provide: DIALOG_DATA, useValue: { course } },
        { provide: DialogRef, useValue: { close } },
        { provide: WorkspaceStore, useValue: { updateCourse, createCourse: vi.fn() } },
      ],
    });
    const fixture = TestBed.createComponent(NewCourseDialog);
    fixture.detectChanges();
    const text = fixture.nativeElement.textContent;
    expect(text).toContain('Edit course');
    expect(text).not.toContain('Create and set defaults');
    const form = (
      fixture.componentInstance as unknown as {
        form: { getRawValue(): object; patchValue(v: object): void };
      }
    ).form;
    expect(form.getRawValue()).toEqual({
      code: 'CENG400',
      term: 'Spring',
      year: '2025',
      name: 'Computer Organization',
    });
    form.patchValue({ name: 'Computer Organization and Design', term: 'Fall', year: '2026' });
    fixture.nativeElement.querySelector('form').dispatchEvent(new Event('submit'));
    expect(updateCourse).toHaveBeenCalledWith('c1', {
      code: 'CENG400',
      name: 'Computer Organization and Design',
      term: 'Fall 2026',
    });
    expect(close).toHaveBeenCalled();
  });
});
