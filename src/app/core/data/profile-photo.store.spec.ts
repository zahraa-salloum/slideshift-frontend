import { dataUrl } from './profile-photo.store';

describe('dataUrl', () => {
  it('turns a picture into a data: address, which the page policy allows', async () => {
    const png = new Blob([new Uint8Array([0x89, 0x50, 0x4e, 0x47])], { type: 'image/png' });
    expect(await dataUrl(png)).toBe('data:image/png;base64,iVBORw==');
  });
});
