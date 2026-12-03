import { createId } from './id';
import { isSupabaseConfigured, supabase } from './supabase';

const MAX_DIM = 1280;
const JPEG_QUALITY = 0.78;
const BUCKET = 'question-photos';

/**
 * 이미지 파일을 캔버스로 축소·압축해 Blob + Data URL을 반환한다.
 * 모바일 고해상도 사진도 용량을 100~300KB 수준으로 줄여 빠르게 업로드한다.
 */
export function compressImageFile(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('이미지 파일을 읽을 수 없습니다.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('올바른 이미지 형식이 아닙니다.'));
      img.onload = () => {
        let { width, height } = img;
        if (width > MAX_DIM || height > MAX_DIM) {
          const ratio = Math.min(MAX_DIM / width, MAX_DIM / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);
        const dataUrl = canvas.toDataURL('image/jpeg', JPEG_QUALITY);
        canvas.toBlob(
          (blob) => resolve({ blob, dataUrl }),
          'image/jpeg',
          JPEG_QUALITY
        );
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

/**
 * 질문 사진을 업로드한다.
 * Supabase Storage 버킷이 있으면 Public URL을 반환하고, 미설정/실패 시 압축된 Data URL로 폴백한다.
 */
export async function uploadQuestionPhoto(file, studentId) {
  const { blob, dataUrl } = await compressImageFile(file);
  if (!isSupabaseConfigured || !supabase || !blob) {
    return { url: dataUrl, name: file.name || 'photo.jpg' };
  }

  const path = `${studentId || 'anon'}/${createId('img')}.jpg`;
  const { error } = await supabase.storage
    .from(BUCKET)
    .upload(path, blob, { contentType: 'image/jpeg', upsert: false });

  if (error) {
    console.warn('Storage 업로드 실패(로컬 인라인 폴백 사용):', error.message);
    return { url: dataUrl, name: file.name || 'photo.jpg' };
  }

  const { data } = supabase.storage.from(BUCKET).getPublicUrl(path);
  return { url: data.publicUrl, name: file.name || 'photo.jpg' };
}

/**
 * Supabase Storage(question-photos)에 업로드된 사진들을 함께 삭제한다.
 * 인라인 Data URL이거나 외부 URL은 무시한다.
 */
export async function deleteQuestionPhotos(photos) {
  if (!isSupabaseConfigured || !supabase || !Array.isArray(photos) || photos.length === 0) return;
  const marker = `/object/public/${BUCKET}/`;
  const paths = photos
    .map((p) => {
      const url = typeof p === 'string' ? p : p?.url;
      if (!url || !url.includes(marker)) return null;
      return decodeURIComponent(url.split(marker)[1].split('?')[0]);
    })
    .filter(Boolean);

  if (paths.length === 0) return;
  const { error } = await supabase.storage.from(BUCKET).remove(paths);
  if (error) {
    console.warn('Storage 사진 정리 실패:', error.message);
  }
}

/**
 * 프로필 사진을 정사각형(320x320) 중앙 크롭 + 압축하여 업로드한다.
 * Storage 버킷 실패/로컬 모드 시 압축 Data URL 반환.
 */
export function compressAvatarFile(file) {
  const SIZE = 320;
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('이미지 파일을 읽을 수 없습니다.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('올바른 이미지 형식이 아닙니다.'));
      img.onload = () => {
        const minSide = Math.min(img.width, img.height);
        const sx = Math.round((img.width - minSide) / 2);
        const sy = Math.round((img.height - minSide) / 2);
        const canvas = document.createElement('canvas');
        canvas.width = SIZE;
        canvas.height = SIZE;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, SIZE, SIZE);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
        canvas.toBlob((blob) => resolve({ blob, dataUrl }), 'image/jpeg', 0.82);
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

export async function uploadAvatarPhoto(file, userId) {
  const { blob, dataUrl } = await compressAvatarFile(file);
  if (!isSupabaseConfigured || !supabase || !blob) {
    return dataUrl;
  }
  const path = `avatars/${userId || 'anon'}_${Date.now()}.jpg`;
  const { error } = await supabase.storage
    .from(BUCKET)
    .upload(path, blob, { contentType: 'image/jpeg', upsert: true });
  if (error) {
    console.warn('프로필 사진 Storage 업로드 실패(인라인 폴백 사용):', error.message);
    return dataUrl;
  }
  const { data } = supabase.storage.from(BUCKET).getPublicUrl(path);
  return data.publicUrl;
}
