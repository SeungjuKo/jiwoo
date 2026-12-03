import { useMemo, useState } from 'react';
import { SUBJECTS } from '../../data/checklists';
import SubmissionCard from './SubmissionCard';

const studentKeyOf = (s) => s.studentId || `${s.studentName}::${s.studentNickname}`;
const studentLabel = (name, nickname) => `${name} (${nickname})`;

export default function SubmissionList({
  submissions,
  filters,
  onFiltersChange,
  cloud,
  onRefresh,
  onMarkRead,
  onReply,
  onDelete,
  onOpenPhoto,
  onAnnotatePhoto,
}) {
  const [expandedId, setExpandedId] = useState(null);

  const students = useMemo(() => {
    const map = new Map();
    submissions.forEach((s) => {
      const key = studentKeyOf(s);
      if (!map.has(key)) map.set(key, studentLabel(s.studentName, s.studentNickname));
    });
    return [...map.entries()];
  }, [submissions]);

  const filtered = submissions.filter((s) => {
    if (filters.student && studentKeyOf(s) !== filters.student) return false;
    if (filters.subject && s.subjectId !== filters.subject) return false;
    if (filters.date && s.date !== filters.date) return false;
    if (filters.unreadOnly && s.readAt) return false;
    return true;
  });

  const setFilter = (patch) => onFiltersChange({ ...filters, ...patch });
  const hasFilter = filters.student || filters.subject || filters.date || filters.unreadOnly;

  const toggleExpand = (id) => {
    const next = expandedId === id ? null : id;
    setExpandedId(next);
    if (next) onMarkRead(next);
  };

  return (
    <div className="section-card">
      <div className="section-head">
        <h3>📥 학생이 제출한 오늘의 숙제 &amp; 체크리스트</h3>
        <div className="row-actions">
          {cloud && (
            <button type="button" className="reset-btn" onClick={onRefresh}>
              🔄 새로고침
            </button>
          )}
          <span className="cl-count">
            {hasFilter ? `${filtered.length} / ` : '총 '}
            {submissions.length}건
          </span>
        </div>
      </div>

      <div className="filter-bar" role="group" aria-label="제출 내역 필터">
        <select
          className="input-control"
          aria-label="학생 선택"
          value={filters.student}
          onChange={(e) => setFilter({ student: e.target.value })}
        >
          <option value="">전체 학생</option>
          {students.map(([key, label]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </select>
        <select
          className="input-control"
          aria-label="과목 선택"
          value={filters.subject}
          onChange={(e) => setFilter({ subject: e.target.value })}
        >
          <option value="">전체 과목</option>
          {SUBJECTS.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
        <input
          type="date"
          className="input-control"
          aria-label="학습 날짜"
          value={filters.date}
          onChange={(e) => setFilter({ date: e.target.value })}
        />
        <label className="check-inline">
          <input
            type="checkbox"
            checked={filters.unreadOnly}
            onChange={(e) => setFilter({ unreadOnly: e.target.checked })}
          />
          안 읽은 것만
        </label>
        {hasFilter && (
          <button
            type="button"
            className="reset-btn"
            onClick={() => onFiltersChange({ student: '', subject: '', date: '', unreadOnly: false })}
          >
            필터 초기화
          </button>
        )}
      </div>

      {submissions.length === 0 ? (
        <div className="empty-box">
          아직 제출된 체크리스트가 없습니다.
          <br />
          학생이 숙제 체크리스트에서 &lsquo;제출하기&rsquo;를 누르면 이곳에 표시됩니다.
        </div>
      ) : filtered.length === 0 ? (
        <div className="empty-box">조건에 맞는 제출 내역이 없습니다.</div>
      ) : (
        filtered.map((sub) => (
          <SubmissionCard
            key={sub.id}
            sub={sub}
            expanded={expandedId === sub.id}
            onToggleExpand={toggleExpand}
            onReply={onReply}
            onDelete={onDelete}
            onOpenPhoto={onOpenPhoto}
            onAnnotatePhoto={onAnnotatePhoto}
          />
        ))
      )}
    </div>
  );
}
