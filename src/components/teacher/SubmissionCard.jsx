import { useState } from 'react';
import { formatDateTime, formatKoreanDate, formatStudyMinutes } from '../../lib/date';
import { PenIcon } from '../Icons';

export default function SubmissionCard({
  sub,
  expanded,
  onToggleExpand,
  onReply,
  onDelete,
  onOpenPhoto,
  onAnnotatePhoto,
}) {
  const [draft, setDraft] = useState(sub.teacherReply || '');
  const [saving, setSaving] = useState(false);
  const unread = !sub.readAt;
  const dirty = draft.trim() !== (sub.teacherReply || '');

  const saveReply = async () => {
    setSaving(true);
    await onReply(sub.id, draft);
    setSaving(false);
  };

  return (
    <article className={`submission-card ${unread ? 'unread' : ''}`}>
      <div className="submission-header">
        <div className="submission-title">
          {unread && <span className="unread-dot" aria-label="읽지 않음" />}
          <span className="hw-tag">{sub.subjectName}</span>
          <span className="submission-student">
            {sub.studentName} ({sub.studentNickname})
          </span>
          <span className="hw-date-tag">제출 시각: {formatDateTime(sub.submittedAt)}</span>
          {sub.syncStatus !== 'synced' && <span className="hw-flag overdue">서버 미전송</span>}
          {sub.studyMinutes > 0 && (
            <span className="hw-flag upcoming">⏱ {formatStudyMinutes(sub.studyMinutes)}</span>
          )}
          {sub.photos?.length > 0 && <span className="hw-flag upcoming">📷 사진 {sub.photos.length}</span>}
          {sub.teacherReply && <span className="hw-flag replied">답변 완료</span>}
        </div>
        <div className="row-actions">
          <button
            type="button"
            className="reset-btn"
            aria-expanded={expanded}
            onClick={() => onToggleExpand(sub.id)}
          >
            {expanded ? '접기' : '상세 보기'}
          </button>
          <button type="button" className="delete-btn" onClick={() => onDelete(sub)}>
            삭제
          </button>
        </div>
      </div>

      <div className="submission-stats">
        <span className="cl-count">
          오늘의 숙제: {sub.homeworkDoneCount} / {sub.homeworkTotalCount} 완료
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
          <strong>📝 학생 질문 메모:</strong> {sub.memo}
        </div>
      )}

      {sub.photos?.length > 0 && (
        <div className="photo-strip">
          {sub.photos.map((photo, idx) => (
            <div key={idx} className="photo-thumb-wrap">
              <button
                type="button"
                className="photo-thumb-btn"
                onClick={() => onOpenPhoto(photo)}
              >
                <img src={photo.url} alt={photo.name || `학생 첨부 사진 ${idx + 1}`} />
              </button>
              {onAnnotatePhoto && (
                <button
                  type="button"
                  className="photo-annotate-btn"
                  title="빨간 펜 첨삭"
                  aria-label="빨간 펜 첨삭"
                  onClick={() => onAnnotatePhoto(sub, photo)}
                >
                  <PenIcon width={12} height={12} />
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {sub.teacherPhotos?.length > 0 && (
        <div className="teacher-reply-banner">
          <strong>선생님 첨삭 사진</strong>
          <div className="photo-strip">
            {sub.teacherPhotos.map((photo, idx) => (
              <button
                key={idx}
                type="button"
                className="photo-thumb-btn"
                onClick={() => onOpenPhoto(photo)}
              >
                <img src={photo.url} alt={`첨삭 사진 ${idx + 1}`} />
              </button>
            ))}
          </div>
        </div>
      )}

      {expanded && (
        <div className="submission-detail-box">
          <p className="detail-date">학습 날짜: {formatKoreanDate(sub.date)}</p>
          {sub.homeworks && sub.homeworks.length > 0 && (
            <div className="detail-block">
              <strong>📌 숙제 체크 상태</strong>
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
                {grp.items.map((item, iIdx) => (
                  <li key={iIdx} className={item.checked ? 'checked' : 'unchecked'}>
                    {item.checked ? '✅' : '⬜'} {item.text}
                  </li>
                ))}
              </ul>
            </div>
          ))}

          <div className="reply-box">
            <label htmlFor={`reply-${sub.id}`}>💬 학생에게 답변 남기기</label>
            <textarea
              id={`reply-${sub.id}`}
              className="input-control"
              rows={3}
              value={draft}
              placeholder="예: 범위 설정은 치환한 변수의 범위를 다시 구해야 해요. 수업 때 같이 볼게요!"
              onChange={(e) => setDraft(e.target.value)}
            />
            <div className="reply-actions">
              {sub.teacherRepliedAt && (
                <span className="hw-date-tag">마지막 답변: {formatDateTime(sub.teacherRepliedAt)}</span>
              )}
              <button
                type="button"
                className="btn btn-primary btn-sm"
                disabled={!dirty || saving}
                onClick={saveReply}
              >
                {saving ? '저장 중...' : '답변 저장'}
              </button>
            </div>
          </div>
        </div>
      )}
    </article>
  );
}
