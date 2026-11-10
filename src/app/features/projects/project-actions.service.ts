import { Injectable, inject } from '@angular/core';
import { Dialog } from '@angular/cdk/dialog';
import { EMPTY, Observable, filter, map, switchMap } from 'rxjs';

import { ProjectsApi } from '../../core/data/projects.api';
import { Project } from '../../core/models/project.model';
import { ConfirmDialog, ConfirmDialogData } from '../../shared/ui/dialog/confirm-dialog';
import { PromptDialog, PromptDialogData } from '../../shared/ui/dialog/prompt-dialog';

/** Rename and delete from a project card. Each asks first, then calls the API. */
@Injectable({ providedIn: 'root' })
export class ProjectActions {
  private readonly dialog = inject(Dialog);
  private readonly api = inject(ProjectsApi);

  rename(project: Project): Observable<Project> {
    const ref = this.dialog.open<string, PromptDialogData>(PromptDialog, {
      data: {
        title: 'Rename project',
        label: 'Project name',
        value: project.title,
        maxLength: 200,
        confirmLabel: 'Save',
      },
      ariaLabel: 'Rename project',
    });
    return ref.closed.pipe(
      filter((title): title is string => !!title && title !== project.title),
      switchMap((title) => this.api.rename(project.id, title)),
    );
  }

  remove(project: Project): Observable<Project> {
    const ref = this.dialog.open<boolean, ConfirmDialogData>(ConfirmDialog, {
      data: {
        title: 'Delete this project?',
        message: `"${project.title}" and its edits will be deleted. This can not be undone.`,
        confirmLabel: 'Delete project',
        danger: true,
      },
      role: 'alertdialog',
      ariaLabel: 'Delete project',
    });
    return ref.closed.pipe(
      switchMap((ok) => (ok ? this.api.delete(project.id) : EMPTY)),
      map(() => project),
    );
  }
}
