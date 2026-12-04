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
const PDF_ACCEPT = '.pdf,application/pdf';
const ACCEPT =
  '.pdf,.pptx,application/pdf,application/vnd.openxmlformats-officedocument.presentationml.presentation';

/** Size with one decimal, as in the design ("12.4 MB"); small files in KB. */
export function megabytes(bytes: number): string {
  if (bytes < 100 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/** Quick checks before anything is sent. The server checks everything again. */
export function fileProblem(file: File, pdfOnly = false): string | null {
  const name = file.name.toLowerCase();
  if (pdfOnly && !name.endsWith('.pdf')) return 'Choose a PDF for PDF to Slides.';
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

  protected readonly pdfOnly = computed(() => this.store.mode() === 'pdf_slides');
  protected readonly accept = computed(() => (this.pdfOnly() ? PDF_ACCEPT : ACCEPT));
  protected readonly deck = computed(() => (this.store.pptxInPdfMode() ? null : this.store.deck()));
  protected readonly maxMb = MAX_MB;
  protected readonly pending = signal<File | null>(null);
  protected readonly progress = signal<number | null>(null);
  /** Sending the file, then the server reading it (no progress events then: a moving bar and a clock). */
  protected readonly phase = signal<'uploading' | 'reading' | null>(null);
  protected readonly elapsed = signal(0);
  private timer?: ReturnType<typeof setInterval>;
  protected readonly error = signal<string | null>(null);
  protected readonly dragging = signal(false);
  private upload?: Subscription;

  protected readonly deckMeta = computed(() => {
    const deck = this.deck();
    if (!deck) return '';
    const unit = deck.kind === 'pdf' ? 'pages' : 'slides';
    return `${deck.slide_count} ${unit} · ${megabytes(deck.size_bytes)} · read`;
  });

  constructor() {
    inject(DestroyRef).onDestroy(() => {
      this.upload?.unsubscribe();
      this.stopClock();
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
    if (on && file) this.take(file);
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
    const problem = fileProblem(file, this.pdfOnly());
    this.error.set(problem);
    if (problem) return;
    this.pending.set(file);
    if (this.store.consent()) this.send(file);
  }

  /** "0:42" for the reading clock. */
  protected clock(seconds: number): string {
    return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
  }

  private startReading(): void {
    if (this.phase() === 'reading') return;
    this.phase.set('reading');
    this.elapsed.set(0);
    this.timer = setInterval(() => this.elapsed.update((s) => s + 1), 1000);
  }

  private stopClock(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = undefined;
  }

  private finish(): void {
    this.stopClock();
    this.phase.set(null);
    this.progress.set(null);
    this.store.uploading.set(false);
  }

  private send(file: File): void {
    this.upload?.unsubscribe();
    this.error.set(null);
    this.progress.set(0);
    this.phase.set('uploading');
    this.stopClock();
    // The deck from before (a saved draft, or the last upload) goes at once, so it can not be
    // used by mistake while the new one is read, and Continue waits for the new one.
    this.store.setDeck(null);
    this.store.uploading.set(true);
    this.upload = this.api.uploadDeck(file, true, this.store.mode()).subscribe({
      next: (event) => {
        if (event.type === HttpEventType.UploadProgress && event.total) {
          this.progress.set(Math.round((event.loaded / event.total) * 100));
          // All bytes sent: the server now reads every slide, which can take minutes.
          if (event.loaded >= event.total) this.startReading();
        } else if (event.type === HttpEventType.Response && event.body) {
          this.store.setDeck(event.body);
          this.finish();
          this.pending.set(null);
        }
      },
      error: (e: unknown) => {
        this.error.set(toApiError(e).message);
        this.finish();
      },
    });
  }
}
