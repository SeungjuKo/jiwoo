import { useState } from 'react';
import { SUBJECTS } from '../../data/checklists';
import { formatDateTime, formatKoreanDate, formatStudyMinutes } from '../../lib/date';

/** 학생용 과거 제출 기록(히스토리) 조회 화면 */
export default function SubmissionHistory({ submissions, onBack, onOpenPhoto }) {
  const [subjectFilter, setSubjectFilter] = useState('');
  const [expandedId, setExpandedId] = useState(submissions[0]?.id || null);

  const filtered = submissions.filter((s) => !subjectFilter || s.subjectId === subjectFilter);

  return (
    <section>
      <div className="detail-header">
        <div className="detail-title-wrap">
          <button type="button" className="btn btn-secondary" onClick={onBack}>
            ← 홈
          </button>
          <h2>📚 나의 제출 기록</h2>
        </div>
        <select
          className="input-control compact-select"
          aria-label="과목 필터"
          value={subjectFilter}
          onChange={(e) => setSubjectFilter(e.target.value)}
        >
          <option value="">전체 과목 ({submissions.length})</option>
          {SUBJECTS.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
      </div>

      {filtered.length === 0 ? (
        <div className="section-card">
          <div className="empty-box">아직 제출한 학습 기록이 없습니다.</div>
        </div>
      ) : (
        filtered.map((sub) => {
          const isExpanded = expandedId === sub.id;
          return (
            <article key={sub.id} className="section-card history-card">
              <div className="submission-header">
                <div className="submission-title">
                  <span className="hw-tag">{sub.subjectName}</span>
                  <span className="submission-student">{formatKoreanDate(sub.date)}</span>
                  <span className="hw-date-tag">제출: {formatDateTime(sub.submittedAt)}</span>
                  {sub.studyMinutes > 0 && (
                    <span className="hw-flag upcoming">⏱ {formatStudyMinutes(sub.studyMinutes)}</span>
                  )}
                  {sub.teacherReply && <span className="hw-flag replied">선생님 답변</span>}
                </div>
                <button
                  type="button"
                  className="reset-btn"
                  aria-expanded={isExpanded}
                  onClick={() => setExpandedId(isExpanded ? null : sub.id)}
                >
                  {isExpanded ? '접기' : '상세 보기'}
                </button>
              </div>

              <div className="submission-stats">
                <span className="cl-count">
                  숙제: {sub.homeworkDoneCount} / {sub.homeworkTotalCount} 완료
                </span>
                {(sub.checklistSummary || []).map((grp) => (
                  <span
                    key={grp.title}
                    className={`cl-count ${
                      grp.totalCount > 0 && grp.checkedCount === grp.totalCount ? 'complete' : ''
                    }`}
                  >
                    {grp.title}: {grp.checkedCount} / {grp.totalCount}
                  </span>
                ))}
              </div>

              {sub.memo && (
                <div className="submission-memo">
                  <strong>📝 나의 질문 메모:</strong> {sub.memo}
                </div>
              )}

              {sub.photos?.length > 0 && (
                <div className="photo-strip">
                  {sub.photos.map((photo, idx) => (
                    <button
                      key={idx}
                      type="button"
                      className="photo-thumb-btn"
                      onClick={() => onOpenPhoto(photo)}
                    >
                      <img src={photo.url} alt={photo.name || `첨부 사진 ${idx + 1}`} />
                    </button>
                  ))}
                </div>
              )}

              {sub.teacherReply && (
                <div className="teacher-reply-banner">
                  <strong>💬 선생님 답변</strong>
                  {sub.teacherRepliedAt && (
                    <span className="hw-date-tag"> ({formatDateTime(sub.teacherRepliedAt)})</span>
                  )}
                  <p>{sub.teacherReply}</p>
                </div>
              )}

              {isExpanded && (
                <div className="submission-detail-box">
                  {sub.homeworks?.length > 0 && (
                    <div className="detail-block">
                      <strong>📌 제출 당시 숙제 상태</strong>
                      <ul className="detail-list">
                        {sub.homeworks.map((h, idx) => (
                          <li key={idx}>
                            {h.done ? '✅' : '⬜'} {h.title}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {(sub.checklistSummary || []).map((grp) => (
                    <div key={grp.title} className="detail-block">
                      <strong>
                        {grp.title} ({grp.checkedCount}/{grp.totalCount})
                      </strong>
                      <ul className="detail-list">
                        {grp.items.map((item, idx) => (
                          <li key={idx} className={item.checked ? 'checked' : 'unchecked'}>
                            {item.checked ? '✅' : '⬜'} {item.text}
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              )}
            </article>
          );
        })
      )}
    </section>
  );
}
