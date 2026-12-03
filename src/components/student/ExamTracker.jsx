import { useMemo, useState } from 'react';
import { SUBJECTS } from '../../data/checklists';
import { computeDDay, formatKoreanDate, getTodayISO } from '../../lib/date';

const EXAM_TYPES = ['내신', '모의고사', '수행평가', '단원평가'];

/** 시험 D-Day 등록 & 과목별 성적 추이 SVG 그래프 */
export default function ExamTracker({ exams, today, readOnly = false, onAdd, onDelete }) {
  const [title, setTitle] = useState('');
  const [examType, setExamType] = useState('내신');
  const [date, setDate] = useState(getTodayISO);
  const [subjectId, setSubjectId] = useState('math');
  const [score, setScore] = useState('');
  const [grade, setGrade] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  const [chartSubject, setChartSubject] = useState('math');

  const upcoming = useMemo(
    () =>
      exams
        .filter((e) => e.date >= today && e.score === null)
        .sort((a, b) => (a.date < b.date ? -1 : 1)),
    [exams, today]
  );

  const scored = useMemo(
    () =>
      exams
        .filter((e) => e.score !== null && (!chartSubject || e.subjectId === chartSubject))
        .sort((a, b) => (a.date < b.date ? -1 : 1)),
    [exams, chartSubject]
  );

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!title.trim() || busy) return;
    setBusy(true);
    const ok = await onAdd({ title, examType, date, subjectId, score, grade, note });
    setBusy(false);
    if (ok) {
      setTitle('');
      setScore('');
      setGrade('');
      setNote('');
    }
  };

  // SVG 꺾은선 좌표 계산
  const chartPoints = useMemo(() => {
    if (scored.length === 0) return [];
    const W = 440;
    const H = 150;
    const padX = 32;
    const padY = 20;
    return scored.map((e, i) => {
      const x =
        scored.length === 1
          ? W / 2
          : padX + (i / (scored.length - 1)) * (W - padX * 2);
      const clamped = Math.max(0, Math.min(100, e.score));
      const y = H - padY - (clamped / 100) * (H - padY * 2);
      return { x, y, item: e };
    });
  }, [scored]);

  return (
    <div className="exam-stack">
      {upcoming.length > 0 && (
        <div className="section-card">
          <div className="section-head">
            <h3>다가오는 시험 D-Day</h3>
          </div>
          <div className="dday-grid">
            {upcoming.map((ex) => {
              const d = computeDDay(ex.date, today);
              return (
                <div key={ex.id} className="dday-card">
                  <div className="dday-card-top">
                    <span className="dday-pill">{d?.label}</span>
                    <span className="hw-flag upcoming">{ex.examType}</span>
                  </div>
                  <div className="dday-card-title">{ex.title}</div>
                  <div className="hw-date-tag">{formatKoreanDate(ex.date)}</div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="section-card">
        <div className="section-head">
          <h3>성적 추이 그래프</h3>
          <select
            className="input-control compact-select"
            aria-label="과목 선택"
            value={chartSubject}
            onChange={(e) => setChartSubject(e.target.value)}
          >
            <option value="">전체 과목</option>
            {SUBJECTS.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </div>

        {chartPoints.length === 0 ? (
          <div className="empty-box">점수가 입력된 시험 기록이 아직 없습니다.</div>
        ) : (
          <div className="score-chart-wrap">
            <svg viewBox="0 0 440 175" className="score-chart-svg" role="img" aria-label="성적 추이 그래프">
              {[0, 50, 100].map((v) => {
                const y = 130 - (v / 100) * 110;
                return (
                  <g key={v}>
                    <line x1="24" y1={y} x2="424" y2={y} className="chart-grid-line" />
                    <text x="4" y={y + 4} className="chart-axis-text">
                      {v}
                    </text>
                  </g>
                );
              })}
              {chartPoints.length > 1 && (
                <polyline
                  fill="none"
                  className="chart-line"
                  points={chartPoints.map((p) => `${p.x},${p.y}`).join(' ')}
                />
              )}
              {chartPoints.map((p) => (
                <g key={p.item.id}>
                  <circle cx={p.x} cy={p.y} r="5" className="chart-point" />
                  <text x={p.x} y={p.y - 10} textAnchor="middle" className="chart-score-label">
                    {p.item.score}점
                  </text>
                  <text x={p.x} y="166" textAnchor="middle" className="chart-axis-text">
                    {p.item.title.slice(0, 8)}
                  </text>
                </g>
              ))}
            </svg>
          </div>
        )}
      </div>

      <div className={readOnly ? '' : 'teacher-grid'}>
        {!readOnly && (
          <div className="section-card">
            <div className="section-head">
              <h3>시험 일정 · 성적 기록</h3>
            </div>
            <form onSubmit={handleSubmit}>
              <div className="form-row">
                <div className="form-group">
                  <label htmlFor="ex-title">시험 이름</label>
                  <input
                    id="ex-title"
                    className="input-control"
                    placeholder="예: 2학기 기말고사"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    required
                  />
                </div>
                <div className="form-group">
                  <label htmlFor="ex-type">구분</label>
                  <select
                    id="ex-type"
                    className="input-control"
                    value={examType}
                    onChange={(e) => setExamType(e.target.value)}
                  >
                    {EXAM_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="form-row">
                <div className="form-group">
                  <label htmlFor="ex-date">시험 날짜</label>
                  <input
                    id="ex-date"
                    type="date"
                    className="input-control"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    required
                  />
                </div>
                <div className="form-group">
                  <label htmlFor="ex-subj">과목</label>
                  <select
                    id="ex-subj"
                    className="input-control"
                    value={subjectId}
                    onChange={(e) => setSubjectId(e.target.value)}
                  >
                    <option value="">전체 (D-Day 일정용)</option>
                    {SUBJECTS.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="form-row">
                <div className="form-group">
                  <label htmlFor="ex-score">점수 (선택, 0~100)</label>
                  <input
                    id="ex-score"
                    type="number"
                    min={0}
                    max={100}
                    step="0.5"
                    className="input-control"
                    placeholder="시험 전이면 비워두세요"
                    value={score}
                    onChange={(e) => setScore(e.target.value)}
                  />
                </div>
                <div className="form-group">
                  <label htmlFor="ex-grade">등급 (선택, 1~9)</label>
                  <input
                    id="ex-grade"
                    type="number"
                    min={1}
                    max={9}
                    className="input-control"
                    placeholder="예: 1"
                    value={grade}
                    onChange={(e) => setGrade(e.target.value)}
                  />
                </div>
              </div>
              <div className="form-group">
                <label htmlFor="ex-note">메모 (선택)</label>
                <input
                  id="ex-note"
                  className="input-control"
                  placeholder="예: 서술형 2번 부분점수 감점"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                />
              </div>
              <button type="submit" className="btn btn-primary btn-block" disabled={busy}>
                {busy ? '저장 중...' : '시험 기록 저장'}
              </button>
            </form>
          </div>
        )}

        <div className="section-card">
          <div className="section-head">
            <h3>전체 시험 기록</h3>
            <span className="cl-count">{exams.length}건</span>
          </div>
          {exams.length === 0 ? (
            <div className="empty-box">등록된 시험 일정이나 성적 기록이 없습니다.</div>
          ) : (
            <div className="hw-list">
              {exams.map((ex) => {
                const subj = SUBJECTS.find((s) => s.id === ex.subjectId);
                return (
                  <div key={ex.id} className="sent-item">
                    <div className="sent-item-top">
                      <div className="submission-title">
                        <span className="hw-flag upcoming">{ex.examType}</span>
                        {subj && <span className="hw-tag">{subj.shortName || subj.name}</span>}
                        <span className="hw-date-tag">{formatKoreanDate(ex.date)}</span>
                      </div>
                      {!readOnly && (
                        <button type="button" className="delete-btn" onClick={() => onDelete(ex)}>
                          삭제
                        </button>
                      )}
                    </div>
                    <div className="sent-title">
                      {ex.title}
                      {ex.score !== null && ` · ${ex.score}점`}
                      {ex.grade !== null && ` (${ex.grade}등급)`}
                    </div>
                    {ex.note && <div className="sent-desc">{ex.note}</div>}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
