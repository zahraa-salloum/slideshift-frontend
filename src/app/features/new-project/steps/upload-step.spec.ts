import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { NEVER } from 'rxjs';

import { WizardApi } from '../../../core/data/wizard.api';
import { WorkspaceStore } from '../../../core/data/workspace.store';
import { WizardStore } from '../wizard.store';
import { UploadStep, fileProblem, megabytes } from './upload-step';

const file = (name: string, size: number) => new File([new Uint8Array(size)], name);

describe('upload checks', () => {
  it('accepts PDF and PowerPoint', () => {
    expect(fileProblem(file('deck.pdf', 10))).toBeNull();
    expect(fileProblem(file('DECK.PPTX', 10))).toBeNull();
  });

  it('blocks PowerPoint before sending it to the upload API in PDF to Slides', () => {
    const sent: string[] = [];
    sessionStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        WizardStore,
        { provide: WorkspaceStore, useValue: { courses: signal(null) } },
        {
          provide: WizardApi,
          useValue: {
            uploadDeck: (file: File) => {
              sent.push(file.name);
              return NEVER;
            },
          },
        },
      ],
    });
    const store = TestBed.inject(WizardStore);
    store.mode.set('pdf_slides');
    store.consent.set(true);
    const fixture = TestBed.createComponent(UploadStep);
    fixture.detectChanges();
    const host: HTMLElement = fixture.nativeElement;
    const input = host.querySelector<HTMLInputElement>('input[type="file"]')!;
    expect(input.accept).toBe('.pdf,application/pdf');
    const drop = (name: string) => {
      const event = new Event('drop');
      Object.defineProperty(event, 'dataTransfer', { value: { files: [file(name, 10)] } });
      host.querySelector('.drop')!.dispatchEvent(event);
      fixture.detectChanges();
    };

    drop('lecture.PPTX');
    expect(host.textContent).toContain('Choose a PDF for PDF to Slides.');
    expect(sent).toEqual([]);
    drop('lecture.PDF');
    expect(sent).toEqual(['lecture.PDF']);
  });

  it('explains what is wrong', () => {
    expect(fileProblem(file('old.ppt', 10))).toContain('.pptx or PDF');
    expect(fileProblem(file('notes.docx', 10))).toContain('PDF or a PowerPoint');
    expect(fileProblem(file('empty.pdf', 0))).toBe('The file is empty.');
    expect(fileProblem(file('big.pdf', 81 * 1024 * 1024))).toContain('80 MB');
  });

  it('shows sizes like the design', () => {
    expect(megabytes(13_002_342)).toBe('12.4 MB');
    expect(megabytes(5_600)).toBe('5 KB');
  });
});
