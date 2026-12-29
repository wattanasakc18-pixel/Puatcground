import { supabase } from '../lib/supabase.js';
import { safeUUID } from '../lib/safeBrowser.js';
import { MAX_AVATAR_SIZE } from '../lib/constants.js';

// อนุญาตเฉพาะไฟล์ภาพแบบ Raster ที่ปลอดภัยเท่านั้น (บล็อก SVG ที่อาจฝัง <script> XSS)
const ALLOWED_MIME_TO_EXT = {
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'image/avif': 'avif',
};

const ALLOWED_EXTS = new Set(['jpg', 'jpeg', 'png', 'webp', 'gif', 'avif']);

function assertSafeImage(file) {
  if (!file) throw new Error('กรุณาเลือกไฟล์รูปภาพ');
  const mime = String(file.type || '').toLowerCase();
  const hasDot = typeof file.name === 'string' && file.name.includes('.');
  const rawExt = hasDot ? file.name.split('.').pop().toLowerCase() : '';

  if (mime === 'image/svg+xml' || rawExt === 'svg') {
    throw new Error('ไม่รองรับไฟล์ SVG กรุณาใช้รูปภาพ JPG, PNG หรือ WEBP');
  }

  if (mime === 'image/heic' || mime === 'image/heif' || rawExt === 'heic' || rawExt === 'heif') {
    throw new Error('ไฟล์รูป HEIC/HEIF จากมือถือไม่รองรับโดยตรง กรุณาบันทึกเป็น JPG หรือ PNG แล้วลองใหม่');
  }

  const extFromMime = ALLOWED_MIME_TO_EXT[mime];
  if (extFromMime) {
    return {
      ext: extFromMime,
      contentType: mime === 'image/jpg' ? 'image/jpeg' : mime,
    };
  }

  // Fallback ตามนามสกุลเฉพาะกรณีเบราว์เซอร์ไม่ระบุ MIME type (หรือส่ง octet-stream)
  if ((!mime || mime === 'application/octet-stream') && ALLOWED_EXTS.has(rawExt)) {
    const safeExt = rawExt === 'jpeg' ? 'jpg' : rawExt;
    return { ext: safeExt, contentType: safeExt === 'jpg' ? 'image/jpeg' : `image/${safeExt}` };
  }

  throw new Error('รองรับเฉพาะไฟล์รูปภาพ JPG, PNG, WEBP หรือ GIF เท่านั้น');
}

async function upload(bucket, path, file, contentType) {
  const { error } = await supabase.storage.from(bucket).upload(path, file, {
    upsert: true,
    contentType,
  });
  if (error) throw error;
  const { data } = supabase.storage.from(bucket).getPublicUrl(path);
  return data.publicUrl;
}

const AVATAR_MAX_DIM = 512;
const AVATAR_COMPRESS_THRESHOLD = 350 * 1024;

// ย่อและบีบอัดรูปโปรไฟล์อัตโนมัติฝั่งเบราว์เซอร์ (รองรับไฟล์ต้นฉบับได้ถึง 10 MB แต่อัปโหลดไวและโหลดหน้าเว็บลื่น)
async function optimizeAvatarFile(file, ext, contentType) {
  if (ext === 'gif' || typeof document === 'undefined' || typeof URL === 'undefined') {
    return { uploadFile: file, ext, contentType };
  }
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = reject;
      el.src = objectUrl;
    });
    const srcW = img.naturalWidth || img.width;
    const srcH = img.naturalHeight || img.height;
    if (!srcW || !srcH) return { uploadFile: file, ext, contentType };

    const maxSide = Math.max(srcW, srcH);
    if (maxSide <= AVATAR_MAX_DIM && file.size <= AVATAR_COMPRESS_THRESHOLD) {
      return { uploadFile: file, ext, contentType };
    }

    const scale = maxSide > AVATAR_MAX_DIM ? AVATAR_MAX_DIM / maxSide : 1;
    const outW = Math.max(1, Math.round(srcW * scale));
    const outH = Math.max(1, Math.round(srcH * scale));

    const canvas = document.createElement('canvas');
    canvas.width = outW;
    canvas.height = outH;
    const ctx = canvas.getContext('2d');
    if (!ctx) return { uploadFile: file, ext, contentType };
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, outW, outH);

    // ใช้ WebP (รองรับพื้นหลังโปร่งใสและไฟล์เล็กมาก) ถ้าเบราว์เซอร์ไม่รองรับจะ fallback เป็น JPEG
    let blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/webp', 0.86));
    let outExt = 'webp';
    let outMime = 'image/webp';
    if (!blob || blob.type !== 'image/webp') {
      blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.86));
      outExt = 'jpg';
      outMime = 'image/jpeg';
    }
    if (!blob || blob.size >= file.size) {
      return { uploadFile: file, ext, contentType };
    }
    const optimized = new File([blob], `avatar_${Date.now()}.${outExt}`, { type: outMime });
    return { uploadFile: optimized, ext: outExt, contentType: outMime };
  } catch {
    return { uploadFile: file, ext, contentType };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export function validateAvatarFile(file) {
  const info = assertSafeImage(file);
  if (file.size > MAX_AVATAR_SIZE) {
    throw new Error('รูปโปรไฟล์ต้องมีขนาดไม่เกิน 10 MB');
  }
  return info;
}

export async function uploadAvatar(userId, file) {
  const { ext, contentType } = validateAvatarFile(file);
  const optimized = await optimizeAvatarFile(file, ext, contentType);
  return upload(
    'avatars',
    `${userId}/avatar_${Date.now()}.${optimized.ext}`,
    optimized.uploadFile,
    optimized.contentType,
  );
}

export function uploadFormImage(userId, file) {
  const { ext, contentType } = assertSafeImage(file);
  return upload('form-uploads', `${userId}/${safeUUID()}.${ext}`, file, contentType);
}

export function uploadEventPoster(eventId, file) {
  const { ext, contentType } = assertSafeImage(file);
  return upload('event-posters', `${eventId}/poster_${Date.now()}.${ext}`, file, contentType);
}
