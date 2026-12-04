import { supabase } from '../lib/supabase.js';

// อนุญาตเฉพาะไฟล์ภาพแบบ Raster ที่ปลอดภัยเท่านั้น (บล็อก SVG ที่อาจฝัง <script> XSS)
const ALLOWED_MIME_TO_EXT = {
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
};

const ALLOWED_EXTS = new Set(['jpg', 'jpeg', 'png', 'webp', 'gif']);

function assertSafeImage(file) {
  if (!file) throw new Error('กรุณาเลือกไฟล์รูปภาพ');
  const mime = String(file.type || '').toLowerCase();
  const hasDot = typeof file.name === 'string' && file.name.includes('.');
  const rawExt = hasDot ? file.name.split('.').pop().toLowerCase() : '';

  if (mime === 'image/svg+xml' || rawExt === 'svg') {
    throw new Error('ไม่รองรับไฟล์ SVG กรุณาใช้รูปภาพ JPG, PNG หรือ WEBP');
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

export function uploadAvatar(userId, file) {
  const { ext, contentType } = assertSafeImage(file);
  return upload('avatars', `${userId}/avatar_${Date.now()}.${ext}`, file, contentType);
}

export function uploadFormImage(userId, file) {
  const { ext, contentType } = assertSafeImage(file);
  return upload('form-uploads', `${userId}/${crypto.randomUUID()}.${ext}`, file, contentType);
}

export function uploadEventPoster(eventId, file) {
  const { ext, contentType } = assertSafeImage(file);
  return upload('event-posters', `${eventId}/poster_${Date.now()}.${ext}`, file, contentType);
}
