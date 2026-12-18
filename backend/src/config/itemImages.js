import { randomUUID } from 'node:crypto';
import { mkdir, writeFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { uploadToCloudinary, deleteFromCloudinary } from './cloudinary.js';
import ApiError from '../utils/ApiError.js';

export const itemImageDir = fileURLToPath(new URL('../../uploads/items/', import.meta.url));
export const itemImagePath = '/uploads/items';
const localId = /^local:([a-f0-9-]{36})$/;

export async function saveItemImage(file) {
  const useLocal = process.env.NODE_ENV === 'development'
    && !process.env.CLOUDINARY_CLOUD_NAME && !process.env.CLOUDINARY_API_KEY
    && !process.env.CLOUDINARY_API_SECRET && !process.env.CLOUDINARY_URL;
  if (!useLocal) {
    const result = await uploadToCloudinary(file.buffer);
    return { url: result.secure_url, publicId: result.public_id };
  }

  const id = randomUUID();
  const origin = process.env.ITEM_IMAGE_ORIGIN || `http://localhost:${process.env.PORT || 7000}`;
  const url = new URL(`${itemImagePath}/${id}.webp`, origin).href;
  let image;
  try {
    const input = sharp(file.buffer, { limitInputPixels: 40_000_000 });
    const { format } = await input.metadata();
    if (!['jpeg', 'png', 'webp', 'gif'].includes(format)) throw new Error('Unsupported format');
    image = await input.rotate().resize(800, 800, { fit: 'inside', withoutEnlargement: true })
      .webp().toBuffer();
  } catch {
    throw ApiError.badRequest('Use a valid JPEG, PNG, WebP or GIF image up to 40 megapixels.');
  }
  await mkdir(itemImageDir, { recursive: true });
  await writeFile(join(itemImageDir, id + '.webp'), image, { flag: 'wx' });
  return { url, publicId: 'local:' + id };
}

export async function deleteItemImage(publicId) {
  const match = localId.exec(publicId);
  if (!match) return deleteFromCloudinary(publicId);
  await rm(join(itemImageDir, match[1] + '.webp'), { force: true });
}
