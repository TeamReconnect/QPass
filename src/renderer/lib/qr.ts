/**
 * QPass — lokalni QR dekoder (jsQR + <canvas>).
 * Autor: Reconnect Dev
 *
 * Slika se učitava isključivo u memoriju renderera (Image -> canvas -> ImageData),
 * dekodira 100 % lokalno i nigdje ne šalje niti trajno sprema.
 */
import jsQR from 'jsqr';
import { TotpImportError } from '../../shared/totp-import.js';

export const QR_IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp'] as const;

export function isSupportedQrImageType(type: string | undefined | null): boolean {
  if (!type) return false;
  const t = type.toLowerCase().split(';')[0]?.trim() ?? '';
  return (QR_IMAGE_TYPES as readonly string[]).includes(t);
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') resolve(reader.result);
      else reject(new TotpImportError('IMAGE_LOAD_FAILED'));
    };
    reader.onerror = () => reject(new TotpImportError('IMAGE_LOAD_FAILED'));
    reader.readAsDataURL(blob);
  });
}

async function loadImageFromBlob(blob: Blob): Promise<HTMLImageElement> {
  // data: URL poštuje strogi CSP (img-src 'self' data:) i ne ostavlja blob: referencu.
  const src = await blobToDataUrl(blob);
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new TotpImportError('IMAGE_LOAD_FAILED'));
    img.src = src;
  });
}

/** Dekodira QR iz već učitane slike; isprobava original i uvećane/umanjene varijante. */
export function decodeQrFromImageElement(img: HTMLImageElement): string | null {
  const w0 = img.naturalWidth || img.width;
  const h0 = img.naturalHeight || img.height;
  if (!w0 || !h0) return null;

  const maxSide = Math.max(w0, h0);
  const attempts: number[] = [];
  if (maxSide > 1600) attempts.push(1600 / maxSide);
  attempts.push(1);
  if (maxSide < 600) attempts.push(Math.min(4, 900 / maxSide));
  if (maxSide < 240) attempts.push(6);

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;

  try {
    for (const scale of attempts) {
      const w = Math.max(1, Math.round(w0 * scale));
      const h = Math.max(1, Math.round(h0 * scale));
      canvas.width = w;
      canvas.height = h;
      // Bijela podloga za prozirne PNG-ove (inače crni pikseli unište kontrast).
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, w, h);
      ctx.drawImage(img, 0, 0, w, h);
      const imageData = ctx.getImageData(0, 0, w, h);
      const result = jsQR(imageData.data, w, h, { inversionAttempts: 'attemptBoth' });
      if (result?.data) return result.data;
    }
    return null;
  } finally {
    // Oslobodi memoriju canvasa (slika sadrži osjetljiv QR sadržaj).
    canvas.width = 1;
    canvas.height = 1;
  }
}

export async function decodeQrFromBlob(blob: Blob): Promise<string> {
  if (blob.type && !isSupportedQrImageType(blob.type)) {
    throw new TotpImportError('UNSUPPORTED_IMAGE');
  }
  const img = await loadImageFromBlob(blob);
  const text = decodeQrFromImageElement(img);
  if (!text) throw new TotpImportError('INVALID_QR');
  return text;
}

export async function decodeQrFromFile(file: File): Promise<string> {
  if (file.type && !isSupportedQrImageType(file.type)) {
    throw new TotpImportError('UNSUPPORTED_IMAGE');
  }
  return decodeQrFromBlob(file);
}

/** Čita sliku iz međuspremnika preko Clipboard API-ja (navigator.clipboard.read). */
export async function readQrFromClipboard(): Promise<string> {
  if (typeof navigator === 'undefined' || !navigator.clipboard || typeof navigator.clipboard.read !== 'function') {
    throw new TotpImportError('CLIPBOARD_UNAVAILABLE');
  }
  let items: ClipboardItems;
  try {
    items = await navigator.clipboard.read();
  } catch {
    throw new TotpImportError('CLIPBOARD_UNAVAILABLE');
  }
  for (const item of items) {
    const type = item.types.find((t) => isSupportedQrImageType(t));
    if (!type) continue;
    try {
      const blob = await item.getType(type);
      return await decodeQrFromBlob(blob);
    } catch (err) {
      if (err instanceof TotpImportError) throw err;
      throw new TotpImportError('IMAGE_LOAD_FAILED');
    }
  }
  throw new TotpImportError('NO_IMAGE_IN_CLIPBOARD');
}

/** Izvuče sliku (PNG/JPEG/WebP) iz ClipboardEvent/DataTransfer (paste događaj). */
export function imageFromClipboardData(data: DataTransfer | null | undefined): File | Blob | null {
  if (!data) return null;
  const items = data.items;
  if (items) {
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      if (!item || item.kind !== 'file' || !isSupportedQrImageType(item.type)) continue;
      const file = item.getAsFile();
      if (file) return file;
    }
  }
  const files = data.files;
  if (files) {
    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      if (file && isSupportedQrImageType(file.type)) return file;
    }
  }
  return null;
}
