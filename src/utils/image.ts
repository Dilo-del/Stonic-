import type { ImageAttachment } from '../types';

const ALLOWED_IMAGE_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/gif',
]);

const MAX_DIMENSION = 1200;

export async function processImageFile(file: File): Promise<ImageAttachment> {
  if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
    throw new Error(
      'Please choose a PNG, JPG, WebP, or GIF image.'
    );
  }

  if (file.size > 10 * 1024 * 1024) {
    throw new Error('Please choose an image smaller than 10 MB.');
  }

  // Keep animated GIFs as-is if small enough
  if (file.type === 'image/gif' && file.size <= 2 * 1024 * 1024) {
    const dataUrl = await readFileAsDataUrl(file);
    const [, base64 = ''] = dataUrl.split(',');
    return {
      mimeType: file.type,
      data: base64,
      previewUrl: dataUrl,
      name: file.name,
    };
  }

  const dataUrl = await readFileAsDataUrl(file);
  const img = await loadImage(dataUrl);

  let width = img.naturalWidth || img.width;
  let height = img.naturalHeight || img.height;

  if (width > MAX_DIMENSION || height > MAX_DIMENSION) {
    const scale = MAX_DIMENSION / Math.max(width, height);
    width = Math.round(width * scale);
    height = Math.round(height * scale);
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    const [, base64 = ''] = dataUrl.split(',');
    return {
      mimeType: file.type,
      data: base64,
      previewUrl: dataUrl,
      name: file.name,
    };
  }

  ctx.drawImage(img, 0, 0, width, height);
  const outputType = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
  const compressedDataUrl = canvas.toDataURL(outputType, 0.85);
  const [, base64 = ''] = compressedDataUrl.split(',');

  return {
    mimeType: outputType,
    data: base64,
    previewUrl: compressedDataUrl,
    name: file.name,
  };
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Could not read the selected image.'));
      }
    };
    reader.onerror = () =>
      reject(new Error('Could not read the selected image.'));
    reader.readAsDataURL(file);
  });
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Invalid image file.'));
    img.src = src;
  });
}
