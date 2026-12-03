import { useCallback, useEffect, useRef, useState } from 'react';

const VIEW_SIZE = 260;
const OUTPUT_SIZE = 400;
const MIN_ZOOM = 1;
const MAX_ZOOM = 3;

function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

function getTouchDistance(touches) {
  const dx = touches[0].clientX - touches[1].clientX;
  const dy = touches[0].clientY - touches[1].clientY;
  return Math.hypot(dx, dy);
}

/**
 * 카카오톡/인스타그램 스타일 원형 프로필 사진 자르기 모달.
 * 드래그로 위치 이동, 슬라이더·핀치줌·마우스 휠로 확대/축소 가능.
 */
export default function AvatarCropModal({ file, onConfirm, onCancel }) {
  const [imgSrc, setImgSrc] = useState('');
  const [natural, setNatural] = useState({ w: 0, h: 0 });
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [busy, setBusy] = useState(false);

  const imgRef = useRef(null);
  const dragRef = useRef(null);
  const pinchRef = useRef(null);

  useEffect(() => {
    if (!file) return undefined;
    const url = URL.createObjectURL(file);
    setImgSrc(url);
    setZoom(1);
    setOffset({ x: 0, y: 0 });
    return () => URL.revokeObjectURL(url);
  }, [file]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onCancel();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onCancel]);

  // 이미지가 원형 뷰(VIEW_SIZE x VIEW_SIZE)를 항상 꽉 채우는 기본 배율
  const baseScale =
    natural.w > 0 && natural.h > 0
      ? Math.max(VIEW_SIZE / natural.w, VIEW_SIZE / natural.h)
      : 1;

  const clampOffset = useCallback(
    (nextX, nextY, nextZoom) => {
      const dispW = natural.w * baseScale * nextZoom;
      const dispH = natural.h * baseScale * nextZoom;
      const maxX = Math.max(0, (dispW - VIEW_SIZE) / 2);
      const maxY = Math.max(0, (dispH - VIEW_SIZE) / 2);
      return {
        x: clamp(nextX, -maxX, maxX),
        y: clamp(nextY, -maxY, maxY),
      };
    },
    [natural.w, natural.h, baseScale]
  );

  const updateZoom = useCallback(
    (nextZoom) => {
      const z = clamp(nextZoom, MIN_ZOOM, MAX_ZOOM);
      setZoom(z);
      setOffset((prev) => clampOffset(prev.x, prev.y, z));
    },
    [clampOffset]
  );

  /* -------------------------- 마우스 드래그 & 휠 -------------------------- */
  const handleMouseDown = (e) => {
    e.preventDefault();
    dragRef.current = { startX: e.clientX, startY: e.clientY, origX: offset.x, origY: offset.y };
  };

  useEffect(() => {
    const onMove = (e) => {
      if (!dragRef.current) return;
      const dx = e.clientX - dragRef.current.startX;
      const dy = e.clientY - dragRef.current.startY;
      setOffset(clampOffset(dragRef.current.origX + dx, dragRef.current.origY + dy, zoom));
    };
    const onUp = () => {
      dragRef.current = null;
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
  }, [clampOffset, zoom]);

  const handleWheel = (e) => {
    e.preventDefault();
    const delta = e.deltaY < 0 ? 0.12 : -0.12;
    updateZoom(zoom + delta);
  };

  /* ----------------------- 아이폰·아이패드 터치 & 핀치줌 ----------------------- */
  const handleTouchStart = (e) => {
    if (e.touches.length === 2) {
      dragRef.current = null;
      pinchRef.current = {
        dist: getTouchDistance(e.touches),
        startZoom: zoom,
      };
    } else if (e.touches.length === 1) {
      pinchRef.current = null;
      dragRef.current = {
        startX: e.touches[0].clientX,
        startY: e.touches[0].clientY,
        origX: offset.x,
        origY: offset.y,
      };
    }
  };

  const handleTouchMove = (e) => {
    if (e.touches.length === 2 && pinchRef.current) {
      const dist = getTouchDistance(e.touches);
      const ratio = dist / pinchRef.current.dist;
      updateZoom(pinchRef.current.startZoom * ratio);
    } else if (e.touches.length === 1 && dragRef.current) {
      const dx = e.touches[0].clientX - dragRef.current.startX;
      const dy = e.touches[0].clientY - dragRef.current.startY;
      setOffset(clampOffset(dragRef.current.origX + dx, dragRef.current.origY + dy, zoom));
    }
  };

  const handleTouchEnd = () => {
    dragRef.current = null;
    pinchRef.current = null;
  };

  /* ------------------------------ 캔버스 크롭 출력 ------------------------------ */
  const handleConfirm = async () => {
    const img = imgRef.current;
    if (!img || !natural.w || busy) return;
    setBusy(true);
    try {
      const canvas = document.createElement('canvas');
      canvas.width = OUTPUT_SIZE;
      canvas.height = OUTPUT_SIZE;
      const ctx = canvas.getContext('2d');

      const totalScale = baseScale * zoom;
      const ratio = OUTPUT_SIZE / VIEW_SIZE;
      const drawW = natural.w * totalScale * ratio;
      const drawH = natural.h * totalScale * ratio;
      const drawX = (OUTPUT_SIZE - drawW) / 2 + offset.x * ratio;
      const drawY = (OUTPUT_SIZE - drawH) / 2 + offset.y * ratio;

      ctx.fillStyle = '#faf7f2';
      ctx.fillRect(0, 0, OUTPUT_SIZE, OUTPUT_SIZE);
      ctx.drawImage(img, drawX, drawY, drawW, drawH);

      const blob = await new Promise((resolve) =>
        canvas.toBlob(resolve, 'image/jpeg', 0.88)
      );
      const croppedFile = new File([blob], 'avatar.jpg', { type: 'image/jpeg' });
      const previewUrl = canvas.toDataURL('image/jpeg', 0.88);
      onConfirm(croppedFile, previewUrl);
    } finally {
      setBusy(false);
    }
  };

  const dispW = natural.w * baseScale * zoom;
  const dispH = natural.h * baseScale * zoom;

  return (
    <div className="modal-backdrop crop-backdrop" onClick={onCancel}>
      <div
        className="modal-card crop-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="crop-modal-title"
        onClick={(e) => e.stopPropagation()}
      >
        <h3 id="crop-modal-title">프로필 사진 맞추기</h3>
        <p>사진을 드래그하거나 확대·축소해서 동그라미 안에 맞춰 주세요.</p>

        <div
          className="crop-stage"
          style={{ width: VIEW_SIZE, height: VIEW_SIZE }}
          onMouseDown={handleMouseDown}
          onWheel={handleWheel}
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
        >
          {imgSrc && (
            <img
              ref={imgRef}
              src={imgSrc}
              alt="자르기 미리보기"
              draggable={false}
              className="crop-img"
              onLoad={(e) => {
                setNatural({
                  w: e.currentTarget.naturalWidth,
                  h: e.currentTarget.naturalHeight,
                });
              }}
              style={{
                width: dispW || 'auto',
                height: dispH || 'auto',
                transform: `translate(-50%, -50%) translate(${offset.x}px, ${offset.y}px)`,
              }}
            />
          )}
          <div className="crop-circle-mask" aria-hidden="true" />
        </div>

        <div className="crop-zoom-row">
          <button
            type="button"
            className="crop-zoom-btn"
            aria-label="축소"
            onClick={() => updateZoom(zoom - 0.15)}
          >
            −
          </button>
          <input
            type="range"
            className="crop-slider"
            aria-label="확대 배율"
            min={MIN_ZOOM}
            max={MAX_ZOOM}
            step={0.02}
            value={zoom}
            onChange={(e) => updateZoom(Number(e.target.value))}
          />
          <button
            type="button"
            className="crop-zoom-btn"
            aria-label="확대"
            onClick={() => updateZoom(zoom + 0.15)}
          >
            +
          </button>
        </div>

        <div className="modal-actions">
          <button type="button" className="btn btn-secondary" onClick={onCancel}>
            취소
          </button>
          <button type="button" className="btn btn-primary" disabled={busy} onClick={handleConfirm}>
            {busy ? '적용 중...' : '이대로 적용'}
          </button>
        </div>
      </div>
    </div>
  );
}
