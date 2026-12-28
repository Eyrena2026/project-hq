import type { Performer } from '../types';

function normalizeNumber(value: unknown, fallback: number, min: number, max: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, value));
}

/** Normalize persisted performer contacts without losing their crop settings. */
export function normalizePerformers(value: unknown): Performer[] {
  if (!Array.isArray(value)) return [];

  const result: Performer[] = [];
  let totalPhotoChars = 0;

  for (const item of value) {
    if (result.length >= 30) break;
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue;

    const row = item as Record<string, unknown>;
    if (
      typeof row.id !== 'string' || !row.id.trim() ||
      typeof row.name !== 'string' || !row.name.trim() ||
      typeof row.role !== 'string' ||
      typeof row.url !== 'string'
    ) continue;
    if (row.name.length > 80 || row.role.length > 120 || row.url.length > 2048) continue;

    if (row.url) {
      try {
        const url = new URL(row.url);
        if (!['https:', 'http:'].includes(url.protocol)) continue;
      } catch {
        continue;
      }
    }

    let photo: string | undefined;
    if (
      typeof row.photo === 'string' &&
      row.photo.length <= 8_000_000 &&
      totalPhotoChars + row.photo.length <= 32_000_000
    ) {
      photo = row.photo;
      totalPhotoChars += photo.length;
    }

    result.push({
      id: row.id,
      name: row.name.trim(),
      role: row.role.trim(),
      url: row.url,
      photo,
      photoX: normalizeNumber(row.photoX, 50, 0, 100),
      photoY: normalizeNumber(row.photoY, 50, 0, 100),
      photoZoom: normalizeNumber(row.photoZoom, 1, 1, 3),
    });
  }

  return result;
}
