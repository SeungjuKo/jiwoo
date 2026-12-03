import { useMemo, useState } from 'react';
import { SUBJECTS } from '../../data/checklists';
import { formatKoreanDate } from '../../lib/date';

const RANGE_OPTIONS = [
  { id: 'today', label: '오늘' },
  { id: 'upcoming', label: '예정' },
  { id: 'past', label: '지난' },
  { id: 'all', label: '전체' },
];

export default function SentHomeworkList({
  homeworks,
  progress,
  students,
  today,
  editingId,
  onEdit,
  onDelete,
}) {
  const [range, setRange] = useState('today');
  const [subject, setSubject] = useState('');

  const studentMap = useMemo(() => {
    const map = new Map();
    students.forEach((s) => map.set(s.id, `${s.name} (${s.nickname})`));
    return map;
  }, [students]);

  const doneByHomework = useMemo(() => {
    const map = new Map();
    progress.forEach((p) => {
      if (!p.done) return;
      if (!map.has(p.homeworkId)) map.set(p.homeworkId, []);
      map.get(p.homeworkId).push(p.studentNickname || p.studentName);
    });
    return map;
  }, [progress]);

  const filtered = homeworks.filter((hw) => {
    if (subject && hw.subject !== subject) return false;
    if (range === 'today') return hw.date === today;
    if (range === 'upcoming') return hw.date > today;
    if (range === 'past') return hw.date < today;
    return true;
  });

  return (
    <div className="section-card">
      <div className="section-head">
        <h3>📋 전송한 숙제 목록</h3>
        <span className="cl-count">
          {filtered.length} / {homeworks.length}건
        </span>
      </div>

      <div className="filter-bar">
        <div className="segmented" role="group" aria-label="기간 선택">
          {RANGE_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              aria-pressed={range === opt.id}
              className={`segmented-btn ${range === opt.id ? 'active' : ''}`}
              onClick={() => setRange(opt.id)}
            >
              {opt.label}
            </button>
          ))}
        </div>
        <select
          className="input-control"
          aria-label="과목 선택"
          value={subject}
          onChange={(e) => setSubject(e.target.value)}
        >
          <option value="">전체 과목</option>
          {SUBJECTS.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
      </div>

      {filtered.length === 0 ? (
        <div className="empty-box">해당하는 숙제가 없습니다.</div>
      ) : (
        filtered.map((hw) => {
          const subj = SUBJECTS.find((s) => s.id === hw.subject) || SUBJECTS[0];
          const doneStudents = doneByHomework.get(hw.id) || [];
          const targetLabel = hw.targetStudentId
            ? studentMap.get(hw.targetStudentId) || '지정 학생'
            : '전체 학생';
          return (
            <div key={hw.id} className={`sent-item ${editingId === hw.id ? 'editing' : ''}`}>
              <div className="sent-item-top">
                <div className="submission-title">
                  <span className="hw-tag">{subj.name}</span>
                  <span className="hw-flag upcoming">{targetLabel}</span>
                  <span className="hw-date-tag">{formatKoreanDate(hw.date)}</span>
                </div>
                <div className="row-actions">
                  <button type="button" className="reset-btn" onClick={() => onEdit(hw)}>
                    수정
                  </button>
                  <button type="button" className="delete-btn" onClick={() => onDelete(hw)}>
                    삭제
                  </button>
                </div>
              </div>
              <div className="sent-title">{hw.title}</div>
              <div className="sent-desc">{hw.description || hw.category}</div>
              <div className="sent-progress">
                {doneStudents.length > 0
                  ? `✅ 완료: ${doneStudents.join(', ')}`
                  : '⏳ 아직 완료한 학생이 없어요'}
              </div>
            </div>
          );
        })
      )}
    </div>
  );
}
