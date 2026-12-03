import { useRef, useState } from 'react';
import { MAX_QUESTION_PHOTOS } from '../../constants';
import { formatDateTime } from '../../lib/date';
import { classifyHomeworks } from '../../lib/homework';
import { uploadQuestionPhoto } from '../../lib/image';
import { clearTimerSeconds } from '../../lib/timer';
import { CameraIcon, ChevronLeftIcon } from '../Icons';
import ChecklistGroup from './ChecklistGroup';
import HomeworkItem from './HomeworkItem';
import StudyTimer from './StudyTimer';

export default function SubjectDetail({
  subject,
  studentId,
  today,
  homeworks,
  doneIds,
  checklistGroups,
  todayChecklist,
  memo,
  submissions,
  cloud,
  submitting,
  onBack,
  onToggleHomework,
  onToggleChecklist,
  onResetGroup,
  onMemoChange,
  onSubmit,
  onRetry,
  onCopyShareLink,
  onOpenPhoto,
  onNotify,
}) {
  const [showPastDone, setShowPastDone] = useState(false);
  const [photos, setPhotos] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [clearMemoAfterSubmit, setClearMemoAfterSubmit] = useState(true);
  const [updateTodaySubmission, setUpdateTodaySubmission] = useState(true);
  const [timerSeconds, setTimerSeconds] = useState(0);
  const fileInputRef = useRef(null);

  const { today: todayHws, overdue, upcoming, pastDone } = classifyHomeworks(
    homeworks,
    today,
    doneIds
  );
  const todayDoneCount = todayHws.filter((h) => doneIds.has(h.id)).length;
  const latest = submissions[0];
  const todaySubmission = submissions.find((s) => s.date === today);
  const failed = submissions.filter((s) => s.syncStatus === 'failed' || s.syncStatus === 'pending');
  const replies = submissions.filter((s) => s.teacherReply || s.teacherPhotos?.length > 0).slice(0, 3);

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
      if (uploaded.length > 0) {
        setPhotos((prev) => [...prev, ...uploaded]);
      }
    } catch (err) {
      onNotify?.(err?.message || '사진을 처리하지 못했습니다.');
    } finally {
      setUploading(false);
    }
  };

  const renderList = (list, variant) =>
    list.map((hw) => (
      <HomeworkItem
        key={hw.id}
        hw={hw}
        done={doneIds.has(hw.id)}
        fallbackTag={subject.name}
        variant={variant}
        onToggle={onToggleHomework}
      />
    ));

  return (
    <section>
      <div className="detail-header">
        <div className="detail-title-wrap">
          <button type="button" className="btn btn-secondary btn-sm" onClick={onBack}>
            <ChevronLeftIcon width={16} height={16} /> 과목 선택
          </button>
          <h2>
            <span
              className="subject-dot-inline"
              style={{ background: subject.color }}
              aria-hidden="true"
            />
            {subject.name}
          </h2>
        </div>
      </div>

      <div className="detail-layout">
        <div>
          <StudyTimer
            key={`${studentId}_${subject.id}_${today}`}
            studentId={studentId}
            subjectId={subject.id}
            today={today}
            onChangeSeconds={setTimerSeconds}
          />

          <div className="section-card">
            <div className="section-head">
              <h3>📌 오늘의 숙제</h3>
              <span
                className={`cl-count ${
                  todayHws.length > 0 && todayDoneCount === todayHws.length ? 'complete' : ''
                }`}
              >
                {todayDoneCount} / {todayHws.length} 완료
              </span>
            </div>

            {todayHws.length === 0 ? (
              <div className="empty-box">오늘 전송된 {subject.name} 숙제가 없습니다.</div>
            ) : (
              <div className="hw-list">{renderList(todayHws, null)}</div>
            )}

            {overdue.length > 0 && (
              <div className="hw-subsection">
                <h4 className="hw-subsection-title overdue">⏰ 밀린 숙제 ({overdue.length})</h4>
                <div className="hw-list">{renderList(overdue, 'overdue')}</div>
              </div>
            )}

            {upcoming.length > 0 && (
              <div className="hw-subsection">
                <h4 className="hw-subsection-title">🗓️ 예정된 숙제 ({upcoming.length})</h4>
                <div className="hw-list">{renderList(upcoming, 'upcoming')}</div>
              </div>
            )}

            {pastDone.length > 0 && (
              <div className="hw-subsection">
                <button
                  type="button"
                  className="link-btn"
                  aria-expanded={showPastDone}
                  onClick={() => setShowPastDone((v) => !v)}
                >
                  {showPastDone ? '▾' : '▸'} 지난 완료 숙제 ({pastDone.length})
                </button>
                {showPastDone && <div className="hw-list">{renderList(pastDone, 'past')}</div>}
              </div>
            )}
          </div>

          <div className="section-card">
            <div className="section-head">
              <h3>
                <label htmlFor="memo-area">📝 수업 전 질문 &amp; 풀이 사진</label>
              </h3>
              <span className="cl-count">
                사진 {photos.length}/{MAX_QUESTION_PHOTOS}
              </span>
            </div>
            <textarea
              id="memo-area"
              className="memo-area"
              value={memo}
              onChange={(e) => onMemoChange(e.target.value)}
              placeholder="예: 수학의 바이블 p.84 유제 3번 - 치환까지는 했는데 범위 설정에서 막혔습니다."
            />

            <div className="photo-upload-row">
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
                <CameraIcon width={15} height={15} />
                {uploading ? '사진 처리 중...' : '풀이·문제 사진 첨부'}
              </button>
              <label className="check-inline">
                <input
                  type="checkbox"
                  checked={clearMemoAfterSubmit}
                  onChange={(e) => setClearMemoAfterSubmit(e.target.checked)}
                />
                제출 후 메모 비우기
              </label>
            </div>

            {photos.length > 0 && (
              <div className="photo-strip">
                {photos.map((photo, idx) => (
                  <div key={idx} className="photo-thumb-wrap">
                    <button
                      type="button"
                      className="photo-thumb-btn"
                      onClick={() => onOpenPhoto(photo)}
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
          </div>

          {replies.length > 0 && (
            <div className="section-card">
              <div className="section-head">
                <h3>선생님 답변 · 첨삭</h3>
              </div>
              <ul className="reply-list">
                {replies.map((s) => (
                  <li key={s.id} className="reply-item">
                    <div className="reply-meta">
                      <span className="hw-date-tag">
                        {formatDateTime(s.teacherRepliedAt || s.submittedAt)}
                      </span>
                    </div>
                    {s.memo && <p className="reply-question">Q. {s.memo}</p>}
                    {s.teacherReply && <p className="reply-answer">A. {s.teacherReply}</p>}
                    {s.teacherPhotos?.length > 0 && (
                      <div className="photo-strip">
                        {s.teacherPhotos.map((photo, idx) => (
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
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <div>
          <div className="section-card">
            <div className="section-head">
              <h3>✅ 숙제할 때 꼭 확인해야 하는 체크리스트</h3>
              <span className="cl-count" title="체크리스트는 매일 새로 시작됩니다">
                오늘 기록
              </span>
            </div>

            {checklistGroups.map((group) => (
              <ChecklistGroup
                key={group.id}
                group={group}
                dayChecklist={todayChecklist}
                onToggle={onToggleChecklist}
                onReset={onResetGroup}
              />
            ))}

            <div className="submit-card">
              <div className="submit-info">
                <h4>오늘의 숙제 체크리스트 제출하기</h4>
                <p>
                  {latest
                    ? `최근 제출: ${formatDateTime(latest.submittedAt)}`
                    : '체크를 마쳤다면 선생님께 오늘의 학습 결과를 제출하세요.'}
                </p>
                {todaySubmission && (
                  <label className="check-inline" style={{ paddingLeft: 0, marginTop: '4px' }}>
                    <input
                      type="checkbox"
                      checked={updateTodaySubmission}
                      onChange={(e) => setUpdateTodaySubmission(e.target.checked)}
                    />
                    오늘 제출한 기록에 이어서 업데이트 (중복 방지)
                  </label>
                )}
                {failed.length > 0 && (
                  <p className="submit-warning">
                    서버로 전송되지 않은 제출이 {failed.length}건 있어요.
                  </p>
                )}
              </div>
              <div className="submit-actions">
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => {
                    const studyMinutes = timerSeconds >= 30 ? Math.max(1, Math.round(timerSeconds / 60)) : 0;
                    onSubmit({
                      photos,
                      studyMinutes,
                      clearMemo: clearMemoAfterSubmit,
                      updateExistingId: updateTodaySubmission && todaySubmission ? todaySubmission.id : '',
                    });
                    setPhotos([]);
                    if (studyMinutes > 0) clearTimerSeconds(studentId, subject.id, today);
                  }}
                  disabled={submitting || uploading}
                >
                  {submitting
                    ? '제출 중...'
                    : todaySubmission && updateTodaySubmission
                    ? '오늘 제출 업데이트'
                    : '제출하기'}
                </button>
                {failed.length > 0 && (
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => failed.forEach((s) => onRetry(s.id))}
                  >
                    다시 보내기
                  </button>
                )}
                {!cloud && latest && (
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => onCopyShareLink(latest)}
                  >
                    선생님 전달 링크 복사
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
