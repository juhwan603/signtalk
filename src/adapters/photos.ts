import { Capacitor } from '@capacitor/core';
import { Camera, CameraResultType, CameraSource } from '@capacitor/camera';
export interface Crop {
  x: number;
  y: number;
  width: number;
  height: number;
}
export const fullCrop: Crop = { x: 0, y: 0, width: 100, height: 100 };
export async function nativePhoto(source: 'camera' | 'gallery'): Promise<string> {
  if (!Capacitor.isNativePlatform()) throw new Error('WEB_INPUT');
  const photo = await Camera.getPhoto({
    quality: 85,
    resultType: CameraResultType.Uri,
    source: source === 'camera' ? CameraSource.Camera : CameraSource.Photos,
    width: 1600,
    height: 1600,
    correctOrientation: true,
    saveToGallery: false,
  });
  if (!photo.webPath) throw new Error('PHOTO_FAILED');
  return fromBlob(await (await fetch(photo.webPath)).blob());
}
export async function fromBlob(blob: Blob): Promise<string> {
  if (blob.size > 12 * 1024 * 1024) throw new Error('PHOTO_SIZE');
  if (!/^image\/(jpeg|png|webp)$/.test(blob.type)) throw new Error('PHOTO_TYPE');
  const url = URL.createObjectURL(blob);
  try {
    return await cropPhoto(url, fullCrop);
  } finally {
    URL.revokeObjectURL(url);
  }
}
export async function cropPhoto(url: string, crop: Crop): Promise<string> {
  const img = new Image();
  img.src = url;
  await img.decode();
  if (img.naturalWidth * img.naturalHeight > 50000000) throw new Error('PHOTO_SIZE');
  const sx = (img.naturalWidth * crop.x) / 100,
    sy = (img.naturalHeight * crop.y) / 100,
    sw = (img.naturalWidth * crop.width) / 100,
    sh = (img.naturalHeight * crop.height) / 100;
  const ratio = Math.min(1, 1280 / Math.max(sw, sh));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(sw * ratio));
  canvas.height = Math.max(1, Math.round(sh * ratio));
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('PHOTO_FAILED');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);
  let data = canvas.toDataURL('image/jpeg', 0.82);
  if (data.length > 1800000) data = canvas.toDataURL('image/jpeg', 0.55);
  if (data.length > 1800000) throw new Error('PHOTO_SIZE');
  return data;
}

let recoveredPath: string | null = null;
export function rememberRestoredPhoto(path: string) {
  recoveredPath = path;
}
export function consumeRestoredPhoto() {
  const path = recoveredPath;
  recoveredPath = null;
  return path;
}
