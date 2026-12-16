import { describe, expect, it } from 'vitest';

import {
  getDroppedImageUrl,
  getRemoteImageName,
  isWorkshopImageTypeAllowed,
  moveGalleryImage,
  parseWorkshopCover,
  parseWorkshopGallery,
  removeGalleryImage,
} from '~workshop/model';

const IMAGES = ['first.webp', 'second.webp', 'third.webp'];

describe('workshop images', () => {
  it('moves an image to a neighbour place', () => {
    expect(moveGalleryImage(IMAGES, 1, -1)).toEqual([
      'second.webp',
      'first.webp',
      'third.webp',
    ]);

    expect(moveGalleryImage(IMAGES, 1, 1)).toEqual([
      'first.webp',
      'third.webp',
      'second.webp',
    ]);
  });

  it('keeps the gallery when there is nowhere to move', () => {
    expect(moveGalleryImage(IMAGES, 0, -1)).toEqual(IMAGES);
    expect(moveGalleryImage(IMAGES, 2, 1)).toEqual(IMAGES);
  });

  it('removes an image by index', () => {
    expect(removeGalleryImage(IMAGES, 0)).toEqual([
      'second.webp',
      'third.webp',
    ]);
  });

  it('accepts only image types supported by the backend', () => {
    expect(
      isWorkshopImageTypeAllowed(
        new File([], 'a.webp', { type: 'image/webp' }),
      ),
    ).toBe(true);

    expect(
      isWorkshopImageTypeAllowed(new File([], 'a.gif', { type: 'image/gif' })),
    ).toBe(false);

    expect(isWorkshopImageTypeAllowed(new File([], 'folder'))).toBe(false);
  });

  it('takes the image address from a dragged browser image', () => {
    const page = 'https://site.example/post';
    const image = 'https://cdn.example/a/dragon.png?w=200';

    expect(getDroppedImageUrl(image, page)).toBe(image);
    expect(getDroppedImageUrl(null, `# note\r\n${page}`)).toBe(page);

    expect(getDroppedImageUrl('blob:https://site.example/1', '')).toBe(
      undefined,
    );

    expect(getRemoteImageName(image)).toBe('dragon.png');
    expect(getRemoteImageName('https://cdn.example/')).toBe('image');
    expect(getRemoteImageName('data:image/png;base64,AA')).toBe('image');
  });

  it('parses backend responses', () => {
    expect(parseWorkshopGallery({ images: IMAGES })).toEqual(IMAGES);

    expect(
      parseWorkshopCover({
        url: '/s3/5e14/a.webp',
        editable: false,
      }),
    ).toEqual({ url: '/s3/5e14/a.webp', editable: false });

    expect(() => parseWorkshopGallery({ images: 'first.webp' })).toThrow();
  });
});
