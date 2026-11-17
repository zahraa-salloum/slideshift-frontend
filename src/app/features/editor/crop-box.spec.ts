import { CropBox, MIN_CROP, dragBox } from './crop-box';

describe('dragBox', () => {
  const box: CropBox = [0.2, 0.2, 0.6, 0.6];

  it('moves the box and keeps it inside the picture', () => {
    expect(dragBox(box, 'move', 0.1, -0.1)).toEqual([0.3, 0.1, 0.7, 0.5]);
    expect(dragBox(box, 'move', 0.9, 0.9)).toEqual([0.6, 0.6, 1, 1]);
    expect(dragBox(box, 'move', -0.9, 0)).toEqual([0, 0.2, 0.4, 0.6]);
  });

  it('resizes from a corner and never past the picture', () => {
    expect(dragBox(box, 'se', 0.2, 0.3)).toEqual([0.2, 0.2, 0.8, 0.9]);
    expect(dragBox(box, 'nw', -0.5, -0.5)).toEqual([0, 0, 0.6, 0.6]);
  });

  it('keeps at least the smallest crop the server accepts', () => {
    const [left, top, right, bottom] = dragBox(box, 'se', -0.9, -0.9);
    expect(right - left).toBeCloseTo(MIN_CROP);
    expect(bottom - top).toBeCloseTo(MIN_CROP);
  });
});
