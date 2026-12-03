import { useEffect, useRef, useState } from 'react';
import { uploadQuestionPhoto } from '../../lib/image';

const PENS = [
  { id: 'red', label: '빨간 펜', color: '#e11d48', width: 4, alpha: 1 },
  { id: 'blue', label: '파란 펜', color: '#2563eb', width: 4, alpha: 1 },
  { id: 'highlighter', label: '형광펜', color: '#facc15', width: 18, alpha: 0.35 },
];

/**
 * 교사용 풀이 사진 빨간 펜 첨삭 모달.
 * 아이패드 애플펜슬·손가락 터치·마우스 드로잉 + 되돌리기(Undo) + 저장 후 Storage 업로드 지원.
 */
export default function PhotoAnnotatorModal({ photo, studentId, onSave, onClose }) {
  const [penId, setPenId] = useState('red');
  const [strokes, setStrokes] = useState([]);
  const [loadedImg, setLoadedImg] = useState(null);
  const [busy, setBusy] = useState(false);

  const canvasRef = useRef(null);
  const currentStrokeRef = useRef(null);

  useEffect(() => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => setLoadedImg(img);
    img.src = photo.url;
  }, [photo.url]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  const redraw = (strokeList) => {
    const canvas = canvasRef.current;
    if (!canvas || !loadedImg) return;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(loadedImg, 0, 0, canvas.width, canvas.height);

    strokeList.forEach((st) => {
      if (st.points.length < 2) return;
      ctx.save();
      ctx.strokeStyle = st.color;
      ctx.lineWidth = st.width;
      ctx.globalAlpha = st.alpha;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(st.points[0].x, st.points[0].y);
      for (let i = 1; i < st.points.length; i += 1) {
        ctx.lineTo(st.points[i].x, st.points[i].y);
      }
      ctx.stroke();
      ctx.restore();
    });
  };

  useEffect(() => {
    if (!loadedImg || !canvasRef.current) return;
    const maxW = 960;
    const scale = loadedImg.width > maxW ? maxW / loadedImg.width : 1;
    canvasRef.current.width = Math.round(loadedImg.width * scale);
    canvasRef.current.height = Math.round(loadedImg.height * scale);
    redraw(strokes);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loadedImg]);

  useEffect(() => {
    redraw(strokes);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [strokes]);

  const getPoint = (e) => {
    const canvas = canvasRef.current;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  };

  const handlePointerDown = (e) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    const pen = PENS.find((p) => p.id === penId) || PENS[0];
    const pt = getPoint(e);
    currentStrokeRef.current = {
      color: pen.color,
      width: pen.width,
      alpha: pen.alpha,
      points: [pt],
    };
  };

  const handlePointerMove = (e) => {
    if (!currentStrokeRef.current) return;
    e.preventDefault();
    currentStrokeRef.current.points.push(getPoint(e));
    redraw([...strokes, currentStrokeRef.current]);
  };

  const handlePointerUp = () => {
    if (!currentStrokeRef.current) return;
    const finished = currentStrokeRef.current;
    currentStrokeRef.current = null;
    if (finished.points.length >= 2) {
      setStrokes((prev) => [...prev, finished]);
    }
  };

  const handleSave = async () => {
    const canvas = canvasRef.current;
    if (!canvas || busy) return;
    setBusy(true);
    try {
      const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.85));
      const file = new File([blob], `annotated_${Date.now()}.jpg`, { type: 'image/jpeg' });
      const uploaded = await uploadQuestionPhoto(file, `annotated_${studentId || 'teacher'}`);
      await onSave(uploaded);
      onClose();
    } catch (err) {
      console.error('첨삭 이미지 저장 실패:', err);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="modal-backdrop crop-backdrop" onClick={onClose}>
      <div
        className="modal-card annotator-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="annotator-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="section-head" style={{ marginBottom: '10px' }}>
          <h3 id="annotator-title">풀이 사진 첨삭</h3>
          <div className="row-actions">
            <button
              type="button"
              className="reset-btn"
              disabled={strokes.length === 0}
              onClick={() => setStrokes((prev) => prev.slice(0, -1))}
            >
              되돌리기
            </button>
            <button
              type="button"
              className="reset-btn"
              disabled={strokes.length === 0}
              onClick={() => setStrokes([])}
            >
              전체 지우기
            </button>
          </div>
        </div>

        <div className="annotator-tools">
          {PENS.map((p) => (
            <button
              key={p.id}
              type="button"
              className={`subject-pill-btn ${penId === p.id ? 'active' : ''}`}
              onClick={() => setPenId(p.id)}
            >
              <span className="pen-dot" style={{ background: p.color }} />
              {p.label}
            </button>
          ))}
        </div>

        <div className="annotator-stage">
          {!loadedImg ? (
            <div className="empty-box">사진을 불러오는 중...</div>
          ) : (
            <canvas
              ref={canvasRef}
              className="annotator-canvas"
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
            />
          )}
        </div>

        <div className="modal-actions">
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            닫기
          </button>
          <button
            type="button"
            className="btn btn-primary"
            disabled={!loadedImg || strokes.length === 0 || busy}
            onClick={handleSave}
          >
            {busy ? '저장 중...' : '첨삭 사진 저장'}
          </button>
        </div>
      </div>
    </div>
  );
}
