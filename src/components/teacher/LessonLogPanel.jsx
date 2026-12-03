import { useState } from 'react';
import { SUBJECTS } from '../../data/checklists';
import { formatKoreanDate, getTodayISO } from '../../lib/date';

const LEVELS = ['상', '중', '하'];

/** 교사용 수업 진도표 & 수업 일지 작성/관리 */
export default function LessonLogPanel({ students, lessonLogs, onAdd, onDelete }) {
  const [date, setDate] = useState(getTodayISO);
  const [studentId, setStudentId] = useState('');
  const [subjectId, setSubjectId] = useState('math');
  const [progressText, setProgressText] = useState('');
  const [understanding, setUnderstanding] = useState('중');
  const [feedback, setFeedback] = useState('');
  const [nextGoal, setNextGoal] = useState('');
  const [busy, setBusy] = useState(false);

  const [filterStudent, setFilterStudent] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!progressText.trim() || busy) return;
    setBusy(true);
    const st = students.find((s) => s.id === studentId);
    const ok = await onAdd({
      date,
      studentId,
      studentName: st ? st.name : '전체 학생',
      studentNickname: st ? st.nickname : '공통',
      subjectId,
      progressText,
      understanding,
      feedback,
      nextGoal,
    });
    setBusy(false);
    if (ok) {
      setProgressText('');
      setFeedback('');
      setNextGoal('');
    }
  };

  const filtered = lessonLogs.filter((l) => !filterStudent || l.studentId === filterStudent);

  return (
    <div className="teacher-grid">
      <div className="section-card">
        <div className="section-head">
          <h3>📖 수업 진도 &amp; 일지 기록</h3>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="form-row">
            <div className="form-group">
              <label htmlFor="log-date">수업 날짜</label>
              <input
                id="log-date"
                type="date"
                className="input-control"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                required
              />
            </div>
            <div className="form-group">
              <label htmlFor="log-student">대상 학생</label>
              <select
                id="log-student"
                className="input-control"
                value={studentId}
                onChange={(e) => setStudentId(e.target.value)}
              >
                <option value="">전체 학생 공통</option>
                {students.map((st) => (
                  <option key={st.id} value={st.id}>
                    {st.name} ({st.nickname})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label htmlFor="log-subject">과목</label>
              <select
                id="log-subject"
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
              <label htmlFor="log-level">수업 이해도</label>
              <select
                id="log-level"
                className="input-control"
                value={understanding}
                onChange={(e) => setUnderstanding(e.target.value)}
              >
                {LEVELS.map((lv) => (
                  <option key={lv} value={lv}>
                    {lv}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="log-progress">오늘 나간 진도</label>
            <input
              id="log-progress"
              className="input-control"
              placeholder="예: 미적분 치환적분법 개념 + 바이블 p.80~88"
              value={progressText}
              onChange={(e) => setProgressText(e.target.value)}
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="log-feedback">수업 피드백 (잘한 점 · 보완할 점)</label>
            <textarea
              id="log-feedback"
              rows={2}
              className="input-control"
              placeholder="예: 개념 백지 설명이 깔끔해졌음. 치환 범위 변환 실수 주의."
              value={feedback}
              onChange={(e) => setFeedback(e.target.value)}
            />
          </div>

          <div className="form-group">
            <label htmlFor="log-next">다음 수업 목표</label>
            <input
              id="log-next"
              className="input-control"
              placeholder="예: 부분적분법 진입 + 오답 별표 문제 최종 점검"
              value={nextGoal}
              onChange={(e) => setNextGoal(e.target.value)}
            />
          </div>

          <button type="submit" className="btn btn-primary btn-block" disabled={busy}>
            {busy ? '저장 중...' : '수업 일지 저장하기'}
          </button>
        </form>
      </div>

      <div className="section-card">
        <div className="section-head">
          <h3>📚 기록된 수업 일지</h3>
          <span className="cl-count">
            {filtered.length} / {lessonLogs.length}건
          </span>
        </div>

        <div className="filter-bar">
          <select
            className="input-control"
            aria-label="학생 필터"
            value={filterStudent}
            onChange={(e) => setFilterStudent(e.target.value)}
          >
            <option value="">전체 학생</option>
            {students.map((st) => (
              <option key={st.id} value={st.id}>
                {st.name} ({st.nickname})
              </option>
            ))}
          </select>
        </div>

        {filtered.length === 0 ? (
          <div className="empty-box">기록된 수업 일지가 없습니다.</div>
        ) : (
          filtered.map((log) => {
            const subj = SUBJECTS.find((s) => s.id === log.subjectId) || SUBJECTS[0];
            return (
              <article key={log.id} className="sent-item">
                <div className="sent-item-top">
                  <div className="submission-title">
                    <span className="hw-tag">{subj.name}</span>
                    <span className="hw-flag upcoming">
                      {log.studentName} ({log.studentNickname})
                    </span>
                    <span className="hw-flag replied">이해도: {log.understanding}</span>
                    <span className="hw-date-tag">{formatKoreanDate(log.date)}</span>
                  </div>
                  <button type="button" className="delete-btn" onClick={() => onDelete(log)}>
                    삭제
                  </button>
                </div>
                <div className="sent-title">{log.progressText}</div>
                {log.feedback && <div className="sent-desc">피드백: {log.feedback}</div>}
                {log.nextGoal && <div className="sent-progress">🎯 다음 목표: {log.nextGoal}</div>}
              </article>
            );
          })
        )}
      </div>
    </div>
  );
}
