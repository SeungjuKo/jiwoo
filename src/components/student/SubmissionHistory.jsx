import { useState } from 'react';
import { SUBJECTS } from '../../data/checklists';
import { formatDateTime, formatKoreanDate, formatStudyMinutes } from '../../lib/date';
import { ChevronLeftIcon } from '../Icons';
import StudyCalendar from './StudyCalendar';

/** 학생용 월간 학습 캘린더 + 과거 제출 기록(히스토리) 조회 화면 */
export default function SubmissionHistory({
  today,
  submissions,
  lessonLogs = [],
  onBack,
  onOpenPhoto,
}) {
  const [subjectFilter, setSubjectFilter] = useState('');
  const [selectedDate, setSelectedDate] = useState('');
  const [expandedId, setExpandedId] = useState(submissions[0]?.id || null);

  const filtered = submissions.filter((s) => {
    if (subjectFilter && s.subjectId !== subjectFilter) return false;
    if (selectedDate && s.date !== selectedDate) return false;
    return true;
  });

  const dayLessons = selectedDate
    ? lessonLogs.filter((l) => l.date === selectedDate)
    : [];

  return (
    <section>
      <div className="detail-header">
        <div className="detail-title-wrap">
          <button type="button" className="btn btn-secondary btn-sm" onClick={onBack}>
            <ChevronLeftIcon width={16} height={16} /> 홈
          </button>
          <h2>학습 캘린더 &amp; 제출 기록</h2>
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

      <StudyCalendar
        today={today}
        submissions={submissions}
        lessonLogs={lessonLogs}
        selectedDate={selectedDate}
        onSelectDate={setSelectedDate}
      />

      {dayLessons.length > 0 && (
        <div className="section-card">
          <div className="section-head">
            <h3>{formatKoreanDate(selectedDate)} 수업 일지</h3>
          </div>
          <ul className="reply-list">
            {dayLessons.map((l) => {
              const subj = SUBJECTS.find((s) => s.id === l.subjectId)?.name || l.subjectId;
              return (
                <li key={l.id} className="reply-item">
                  <div className="reply-meta">
                    <span className="hw-tag">{subj}</span>
                    <span className="hw-flag upcoming">이해도: {l.understanding}</span>
                  </div>
                  <p className="reply-answer">진도: {l.progressText}</p>
                  {l.feedback && <p className="reply-question">피드백: {l.feedback}</p>}
                  {l.nextGoal && <p className="reply-question">다음 목표: {l.nextGoal}</p>}
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {filtered.length === 0 ? (
        <div className="section-card">
          <div className="empty-box">
            {selectedDate
              ? `${formatKoreanDate(selectedDate)}에 제출한 기록이 없습니다.`
              : '아직 제출한 학습 기록이 없습니다.'}
          </div>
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
                    <span className="hw-flag upcoming">{formatStudyMinutes(sub.studyMinutes)}</span>
                  )}
                  {(sub.teacherReply || sub.teacherPhotos?.length > 0) && (
                    <span className="hw-flag replied">선생님 피드백</span>
                  )}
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
                  <strong>나의 질문 메모:</strong> {sub.memo}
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

              {(sub.teacherReply || sub.teacherPhotos?.length > 0) && (
                <div className="teacher-reply-banner">
                  <strong>선생님 답변 · 첨삭</strong>
                  {sub.teacherRepliedAt && (
                    <span className="hw-date-tag"> ({formatDateTime(sub.teacherRepliedAt)})</span>
                  )}
                  {sub.teacherReply && <p>{sub.teacherReply}</p>}
                  {sub.teacherPhotos?.length > 0 && (
                    <div className="photo-strip">
                      {sub.teacherPhotos.map((photo, idx) => (
                        <button
                          key={idx}
                          type="button"
                          className="photo-thumb-btn"
                          onClick={() => onOpenPhoto(photo)}
                        >
                          <img src={photo.url} alt={`선생님 첨삭 사진 ${idx + 1}`} />
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {isExpanded && (
                <div className="submission-detail-box">
                  {sub.homeworks?.length > 0 && (
                    <div className="detail-block">
                      <strong>제출 당시 숙제 상태</strong>
                      <ul className="detail-list">
                        {sub.homeworks.map((h, idx) => (
                          <li key={idx}>
                            {h.done ? '●' : '○'} {h.title}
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
                            {item.checked ? '✓' : '·'} {item.text}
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
