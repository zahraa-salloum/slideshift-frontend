import { fileProblem, megabytes } from './upload-step';

const file = (name: string, size: number) => new File([new Uint8Array(size)], name);

describe('upload checks', () => {
  it('accepts PDF and PowerPoint', () => {
    expect(fileProblem(file('deck.pdf', 10))).toBeNull();
    expect(fileProblem(file('DECK.PPTX', 10))).toBeNull();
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
