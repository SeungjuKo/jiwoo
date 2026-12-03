import { useEffect } from 'react';

/** 첨부 사진 확대 보기 모달 */
export default function PhotoLightbox({ photo, onClose }) {
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  if (!photo) return null;

  return (
    <div className="modal-backdrop lightbox-backdrop" onClick={onClose}>
      <div
        className="lightbox-card"
        role="dialog"
        aria-modal="true"
        aria-label="사진 크게 보기"
        onClick={(e) => e.stopPropagation()}
      >
        <button type="button" className="lightbox-close" aria-label="닫기" onClick={onClose}>
          ×
        </button>
        <img src={photo.url} alt={photo.name || '첨부 사진'} className="lightbox-img" />
      </div>
    </div>
  );
}
