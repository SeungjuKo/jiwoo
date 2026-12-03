import { useState } from 'react';

/** 다음 수업 일정 & D-Day 설정 폼 (교사용) */
export default function LessonScheduleForm({ nextLesson, onSave }) {
  const [date, setDate] = useState(nextLesson?.date || '');
  const [time, setTime] = useState(nextLesson?.time || '');
  const [note, setNote] = useState(nextLesson?.note || '');
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    await onSave({ date, time, note });
    setBusy(false);
  };

  const handleClear = async () => {
    setBusy(true);
    const ok = await onSave({ date: '', time: '', note: '' });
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
        {nextLesson?.date && (
          <button type="button" className="reset-btn" disabled={busy} onClick={handleClear}>
            일정 비우기
          </button>
        )}
      </div>
      <p className="hero-date" style={{ marginBottom: '14px' }}>
        날짜를 설정하면 학생 홈 화면 상단에 D-Day 배너와 수업 준비 메모가 표시됩니다.
      </p>
      <form onSubmit={handleSubmit}>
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
