import { useRef, useState } from 'react';
import { MAX_QUESTION_PHOTOS } from '../../constants';
import { SUBJECTS } from '../../data/checklists';
import { formatDateTime } from '../../lib/date';
import { uploadQuestionPhoto } from '../../lib/image';

/** 별표(★ 질문) · 세모(△ 오답) 문제 트래커 (학생/교사 공용, 사진 첨부 지원) */
export default function ProblemTracker({
  studentId,
  problems,
  isTeacherView,
  onAdd,
  onToggleResolved,
  onDelete,
  onOpenPhoto,
  onNotify,
  onBack,
}) {
  const [subjectId, setSubjectId] = useState('math');
  const [book, setBook] = useState('');
  const [location, setLocation] = useState('');
  const [mark, setMark] = useState('star');
  const [note, setNote] = useState('');
  const [photos, setPhotos] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [busy, setBusy] = useState(false);
  const fileInputRef = useRef(null);

  const [filterSubject, setFilterSubject] = useState('');
  const [filterMark, setFilterMark] = useState('');
  const [showResolved, setShowResolved] = useState(false);

  const handleFileChange = async (e) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (files.length === 0) return;

    const remaining = MAX_QUESTION_PHOTOS - photos.length;
    if (remaining <= 0) {
      onNotify?.(`사진은 최대 ${MAX_QUESTION_PHOTOS}장까지 첨부할 수 있습니다.`);
      return;
    }

    setUploading(true);
    try {
      const uploaded = [];
      for (const file of files.slice(0, remaining)) {
        if (!file.type.startsWith('image/')) continue;
        uploaded.push(await uploadQuestionPhoto(file, studentId));
      }
      if (uploaded.length > 0) setPhotos((prev) => [...prev, ...uploaded]);
    } catch (err) {
      onNotify?.(err?.message || '사진을 처리하지 못했습니다.');
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!location.trim() || busy || uploading) return;
    setBusy(true);
    const ok = await onAdd({ subjectId, book, location, mark, note, photos });
    setBusy(false);
    if (ok) {
      setLocation('');
      setNote('');
      setPhotos([]);
    }
  };

  const filtered = problems.filter((p) => {
    if (filterSubject && p.subjectId !== filterSubject) return false;
    if (filterMark && p.mark !== filterMark) return false;
    if (!showResolved && p.resolved) return false;
    return true;
  });

  const unresolvedStar = problems.filter((p) => !p.resolved && p.mark === 'star').length;
  const unresolvedTri = problems.filter((p) => !p.resolved && p.mark === 'triangle').length;

  return (
    <section>
      {!isTeacherView && (
        <div className="detail-header">
          <div className="detail-title-wrap">
            <button type="button" className="btn btn-secondary" onClick={onBack}>
              ← 홈
            </button>
            <h2>⭐ 별표 · △ 세모 문제 트래커</h2>
          </div>
          <div className="row-actions">
            <span className="hw-flag overdue">★ 질문 {unresolvedStar}</span>
            <span className="hw-flag upcoming">△ 다시 풀기 {unresolvedTri}</span>
          </div>
        </div>
      )}

      <div className={isTeacherView ? '' : 'teacher-grid'}>
        {!isTeacherView && (
          <div className="section-card">
            <div className="section-head">
              <h3>➕ 질문 · 다시 풀 문제 기록</h3>
              <span className="cl-count">
                사진 {photos.length}/{MAX_QUESTION_PHOTOS}
              </span>
            </div>
            <form onSubmit={handleSubmit}>
              <div className="form-row">
                <div className="form-group">
                  <label htmlFor="prob-subject">과목</label>
                  <select
                    id="prob-subject"
                    className="input-control"
                    value={subjectId}
                    onChange={(e) => setSubjectId(e.target.value)}
                  >
                    {SUBJECTS.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="form-group">
                  <label htmlFor="prob-mark">표시</label>
                  <select
                    id="prob-mark"
                    className="input-control"
                    value={mark}
                    onChange={(e) => setMark(e.target.value)}
                  >
                    <option value="star">★ 별표 (질문할 문제)</option>
                    <option value="triangle">△ 세모 (다시 풀 문제)</option>
                  </select>
                </div>
              </div>
              <div className="form-row">
                <div className="form-group">
                  <label htmlFor="prob-book">교재 / 프린트</label>
                  <input
                    id="prob-book"
                    className="input-control"
                    placeholder="예: 수학의 바이블 미적분"
                    value={book}
                    onChange={(e) => setBook(e.target.value)}
                  />
                </div>
                <div className="form-group">
                  <label htmlFor="prob-loc">페이지 · 번호</label>
                  <input
                    id="prob-loc"
                    className="input-control"
                    placeholder="예: p.84 유제 3번"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    required
                  />
                </div>
              </div>
              <div className="form-group">
                <label htmlFor="prob-note">어디서부터 막혔는지 (구체적으로)</label>
                <textarea
                  id="prob-note"
                  rows={3}
                  className="input-control"
                  placeholder="예: 치환까지는 했는데 새로운 변수의 범위 설정에서 막혔습니다."
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                />
              </div>

              <div className="photo-upload-row" style={{ marginBottom: '12px' }}>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  multiple
                  className="sr-only"
                  onChange={handleFileChange}
                />
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  disabled={uploading || photos.length >= MAX_QUESTION_PHOTOS}
                  onClick={() => fileInputRef.current?.click()}
                >
                  {uploading ? '사진 처리 중...' : '📷 문제·풀이 사진 첨부'}
                </button>
              </div>

              {photos.length > 0 && (
                <div className="photo-strip" style={{ marginBottom: '12px' }}>
                  {photos.map((photo, idx) => (
                    <div key={idx} className="photo-thumb-wrap">
                      <button
                        type="button"
                        className="photo-thumb-btn"
                        onClick={() => onOpenPhoto?.(photo)}
                      >
                        <img src={photo.url} alt={photo.name || `첨부 사진 ${idx + 1}`} />
                      </button>
                      <button
                        type="button"
                        className="photo-remove-btn"
                        aria-label="사진 삭제"
                        onClick={() => setPhotos((prev) => prev.filter((_, i) => i !== idx))}
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <button type="submit" className="btn btn-primary btn-block" disabled={busy || uploading}>
                {busy ? '기록 중...' : '문제 기록하기'}
              </button>
            </form>
          </div>
        )}

        <div className="section-card">
          <div className="section-head">
            <h3>📋 {isTeacherView ? '학생별 별표·세모 질문 목록' : '나의 별표·세모 목록'}</h3>
            <span className="cl-count">
              {filtered.length} / {problems.length}개
            </span>
          </div>

          <div className="filter-bar">
            <select
              className="input-control"
              aria-label="과목 선택"
              value={filterSubject}
              onChange={(e) => setFilterSubject(e.target.value)}
            >
              <option value="">전체 과목</option>
              {SUBJECTS.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
            <select
              className="input-control"
              aria-label="표시 유형"
              value={filterMark}
              onChange={(e) => setFilterMark(e.target.value)}
            >
              <option value="">★ · △ 전체</option>
              <option value="star">★ 별표 (질문)</option>
              <option value="triangle">△ 세모 (오답)</option>
            </select>
            <label className="check-inline">
              <input
                type="checkbox"
                checked={showResolved}
                onChange={(e) => setShowResolved(e.target.checked)}
              />
              해결 완료(○) 포함
            </label>
          </div>

          {filtered.length === 0 ? (
            <div className="empty-box">
              {showResolved
                ? '기록된 문제가 없습니다.'
                : '남아 있는 별표·세모 문제가 없습니다! 아주 훌륭해요 👏'}
            </div>
          ) : (
            <div className="hw-list">
              {filtered.map((p) => {
                const subj = SUBJECTS.find((s) => s.id === p.subjectId) || SUBJECTS[0];
                return (
                  <div key={p.id} className={`hw-item problem-item ${p.resolved ? 'done' : ''}`}>
                    <input
                      type="checkbox"
                      className="custom-check"
                      aria-label={`${p.location} 해결 완료`}
                      checked={p.resolved}
                      onChange={() => onToggleResolved(p.id)}
                    />
                    <div className="hw-body">
                      <div className="hw-meta-row">
                        <span className={`hw-flag ${p.mark === 'star' ? 'overdue' : 'upcoming'}`}>
                          {p.mark === 'star' ? '★ 별표' : '△ 세모'}
                        </span>
                        <span className="hw-tag">{subj.name}</span>
                        {isTeacherView && (
                          <span className="submission-student">
                            {p.studentName} ({p.studentNickname})
                          </span>
                        )}
                        <span className="hw-date-tag">{formatDateTime(p.createdAt)}</span>
                      </div>
                      <div className="hw-title">
                        {p.book ? `${p.book} · ` : ''}
                        {p.location}
                      </div>
                      {p.note && <div className="hw-desc">{p.note}</div>}
                      {p.photos?.length > 0 && (
                        <div className="photo-strip">
                          {p.photos.map((photo, idx) => (
                            <button
                              key={idx}
                              type="button"
                              className="photo-thumb-btn"
                              onClick={() => onOpenPhoto?.(photo)}
                            >
                              <img src={photo.url} alt={photo.name || `문제 사진 ${idx + 1}`} />
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                    <button type="button" className="delete-btn" onClick={() => onDelete(p)}>
                      삭제
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
