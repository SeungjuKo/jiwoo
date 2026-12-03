import { useState } from 'react';
import { EMPTY_LESSON_SLOT, normalizeNextLessons } from '../../lib/mappers';

/** 다음 수업 일정 & D-Day 설정 폼 (전체 공통 + 학생별 개별 일정 지원) */
export default function LessonScheduleForm({ nextLessons, students, onSave }) {
  const norm = normalizeNextLessons(nextLessons);
  const [targetStudentId, setTargetStudentId] = useState('');
  const currentSlot = targetStudentId
    ? { ...EMPTY_LESSON_SLOT, ...(norm.byStudent[targetStudentId] || {}) }
    : norm.default;

  const [date, setDate] = useState(currentSlot.date);
  const [time, setTime] = useState(currentSlot.time);
  const [note, setNote] = useState(currentSlot.note);
  const [busy, setBusy] = useState(false);

  const handleSelectTarget = (nextId) => {
    setTargetStudentId(nextId);
    const slot = nextId
      ? { ...EMPTY_LESSON_SLOT, ...(norm.byStudent[nextId] || {}) }
      : norm.default;
    setDate(slot.date);
    setTime(slot.time);
    setNote(slot.note);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    await onSave({ date, time, note }, targetStudentId);
    setBusy(false);
  };

  const handleClear = async () => {
    setBusy(true);
    const ok = await onSave({ date: '', time: '', note: '' }, targetStudentId);
    setBusy(false);
    if (ok) {
      setDate('');
      setTime('');
      setNote('');
    }
  };

  return (
    <div className="section-card">
      <div className="section-head">
        <h3>🗓️ 다음 수업 일정 &amp; D-Day 설정</h3>
        {currentSlot.date && (
          <button type="button" className="reset-btn" disabled={busy} onClick={handleClear}>
            일정 비우기
          </button>
        )}
      </div>
      <p className="hero-date" style={{ marginBottom: '14px' }}>
        학생별로 다른 수업 일정을 지정할 수 있습니다. 개별 일정이 없는 학생에게는 전체 공통 일정이 표시됩니다.
      </p>
      <form onSubmit={handleSubmit}>
        <div className="form-group">
          <label htmlFor="lesson-target">대상 학생</label>
          <select
            id="lesson-target"
            className="input-control"
            value={targetStudentId}
            onChange={(e) => handleSelectTarget(e.target.value)}
          >
            <option value="">전체 학생 공통</option>
            {students.map((st) => (
              <option key={st.id} value={st.id}>
                {st.name} ({st.nickname})
                {norm.byStudent[st.id]?.date ? ` · ${norm.byStudent[st.id].date}` : ''}
              </option>
            ))}
          </select>
        </div>

        <div className="form-row">
          <div className="form-group">
            <label htmlFor="lesson-date">다음 수업 날짜</label>
            <input
              id="lesson-date"
              type="date"
              className="input-control"
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </div>
          <div className="form-group">
            <label htmlFor="lesson-time">수업 시간</label>
            <input
              id="lesson-time"
              type="time"
              className="input-control"
              value={time}
              onChange={(e) => setTime(e.target.value)}
            />
          </div>
        </div>
        <div className="form-group">
          <label htmlFor="lesson-note">수업 준비 메모</label>
          <input
            id="lesson-note"
            type="text"
            className="input-control"
            placeholder="예: 미적분 개념노트 + 바이블 p.80~95 검사"
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </div>
        <button type="submit" className="btn btn-primary btn-block" disabled={busy}>
          {busy ? '저장 중...' : '수업 일정 저장'}
        </button>
      </form>
    </div>
  );
}
