const MAX_DIMENSION = 1800;
const JPEG_QUALITY = 0.82;

function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => typeof reader.result === 'string' ? resolve(reader.result) : reject(new Error('Не удалось прочитать изображение.'));
    reader.onerror = () => reject(new Error('Не удалось прочитать изображение.'));
    reader.readAsDataURL(file);
  });
}

export async function compressImage(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) throw new Error('Выбранный файл не является изображением.');
  // Preserve animated and vector formats instead of flattening them through canvas.
  if (['image/gif', 'image/webp', 'image/svg+xml'].includes(file.type) || typeof createImageBitmap !== 'function') return readAsDataUrl(file);

  let bitmap: ImageBitmap | undefined;
  try {
    bitmap = await createImageBitmap(file);
    const scale = Math.min(1, MAX_DIMENSION / Math.max(bitmap.width, bitmap.height));
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));
    if (scale === 1 && file.size <= 500 * 1024) return await readAsDataUrl(file);

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d');
    if (!context) return readAsDataUrl(file);
    context.drawImage(bitmap, 0, 0, width, height);

    // Keep PNG transparency; photographs in other formats are stored as optimized JPEG.
    const outputType = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
    return canvas.toDataURL(outputType, JPEG_QUALITY);
  } catch {
    return readAsDataUrl(file);
  } finally {
    bitmap?.close();
  }
}
