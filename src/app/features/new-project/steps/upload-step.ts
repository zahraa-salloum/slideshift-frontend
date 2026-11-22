import { HttpEventType } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Subscription } from 'rxjs';

import { WizardApi } from '../../../core/data/wizard.api';
import { WorkspaceStore } from '../../../core/data/workspace.store';
import { toApiError } from '../../../core/http/api-error';
import { Alert } from '../../../shared/ui/alert/alert';
import { Checkbox } from '../../../shared/ui/checkbox/checkbox';
import { Dropdown, DropdownOption } from '../../../shared/ui/dropdown/dropdown';
import { Icon } from '../../../shared/ui/icon/icon';
import { WizardStore } from '../wizard.store';

const MAX_MB = 80; // the server's max_upload_bytes (row 280)
const ACCEPT =
  '.pdf,.pptx,application/pdf,application/vnd.openxmlformats-officedocument.presentationml.presentation';

/** Size with one decimal, as in the design ("12.4 MB"); small files in KB. */
export function megabytes(bytes: number): string {
  if (bytes < 100 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/** Quick checks before anything is sent. The server checks everything again. */
export function fileProblem(file: File): string | null {
  const name = file.name.toLowerCase();
  if (name.endsWith('.ppt')) {
    return 'Old .ppt files are not supported. Save it as .pptx or PDF in PowerPoint first.';
  }
  if (!name.endsWith('.pdf') && !name.endsWith('.pptx')) {
    return 'Upload a PDF or a PowerPoint (.pptx) file.';
  }
  if (file.size === 0) return 'The file is empty.';
  if (file.size > MAX_MB * 1024 * 1024) return `The file is larger than ${MAX_MB} MB.`;
  return null;
}

/**
 * Step 2: course, project name and the deck. The deck is uploaded as soon as a file is
 * picked and the permission box is ticked. Reading it does not call the model.
 */
@Component({
  selector: 'ss-upload-step',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, Alert, Checkbox, Dropdown, Icon],
  templateUrl: './upload-step.html',
  styleUrls: ['./step.css', './upload-step.css'],
})
export class UploadStep {
  protected readonly store = inject(WizardStore);
  protected readonly workspace = inject(WorkspaceStore);
  protected readonly courseOptions = computed<DropdownOption[]>(() =>
    (this.workspace.courses() ?? []).map((c) => ({ value: c.id, label: c.code, hint: c.name })),
  );
  private readonly api = inject(WizardApi);

  protected readonly accept = ACCEPT;
  protected readonly maxMb = MAX_MB;
  protected readonly pending = signal<File | null>(null);
  protected readonly progress = signal<number | null>(null);
  protected readonly error = signal<string | null>(null);
  protected readonly dragging = signal(false);
  private upload?: Subscription;

  protected readonly deckMeta = computed(() => {
    const deck = this.store.deck();
    return deck ? `${deck.slide_count} slides · ${megabytes(deck.size_bytes)} · read` : '';
  });

  constructor() {
    inject(DestroyRef).onDestroy(() => {
      this.upload?.unsubscribe();
      this.store.uploading.set(false);
    });
    // Fill the next steps from the course defaults once the courses are known.
    effect(() => {
      const courses = this.workspace.courses();
      const id = this.store.courseId();
      untracked(() => {
        if (!courses?.length) return;
        // A course in the saved draft that was deleted since: start again from the first course.
        const kept = courses.find((c) => c.id === id);
        if (!kept) this.store.applyCourse(courses[0]);
      });
    });
  }

  protected chooseCourse(id: string): void {
    const course = this.workspace.courses()?.find((c) => c.id === id);
    if (course) this.store.applyCourse(course);
  }

  protected setTitle(event: Event): void {
    this.store.title.set((event.target as HTMLInputElement).value.slice(0, 200));
    this.store.save();
  }

  protected setConsent(on: boolean): void {
    this.store.consent.set(on);
    this.store.save();
    const file = this.pending();
    if (on && file) this.send(file);
  }

  protected onPick(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = ''; // picking the same file again still fires a change
    if (file) this.take(file);
  }

  protected onDrop(event: DragEvent): void {
    event.preventDefault();
    this.dragging.set(false);
    const file = event.dataTransfer?.files?.[0];
    if (file) this.take(file);
  }

  protected onDragOver(event: DragEvent): void {
    event.preventDefault();
    this.dragging.set(true);
  }

  private take(file: File): void {
    const problem = fileProblem(file);
    this.error.set(problem);
    if (problem) return;
    this.pending.set(file);
    if (this.store.consent()) this.send(file);
  }

  private send(file: File): void {
    this.upload?.unsubscribe();
    this.error.set(null);
    this.progress.set(0);
    // The deck from before (a saved draft, or the last upload) goes at once, so it can not be
    // used by mistake while the new one is read, and Continue waits for the new one.
    this.store.setDeck(null);
    this.store.uploading.set(true);
    this.upload = this.api.uploadDeck(file, true).subscribe({
      next: (event) => {
        if (event.type === HttpEventType.UploadProgress && event.total) {
          // Reading the deck happens after the upload, so stop at 90 until the answer comes.
          this.progress.set(Math.round((event.loaded / event.total) * 90));
        } else if (event.type === HttpEventType.Response && event.body) {
          this.store.setDeck(event.body);
          this.store.uploading.set(false);
          this.pending.set(null);
          this.progress.set(null);
        }
      },
      error: (e: unknown) => {
        this.error.set(toApiError(e).message);
        this.store.uploading.set(false);
        this.progress.set(null);
      },
    });
  }
}
