import { useState } from 'react';
import { CHECKLIST_TEMPLATES } from '../../data/checklists';
import { formatDateTime } from '../../lib/date';
import { classifyHomeworks } from '../../lib/homework';
import ChecklistGroup from './ChecklistGroup';
import HomeworkItem from './HomeworkItem';

export default function SubjectDetail({
  subject,
  today,
  homeworks,
  doneIds,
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
}) {
  const [showPastDone, setShowPastDone] = useState(false);
  const groups = CHECKLIST_TEMPLATES[subject.id] || [];
  const { today: todayHws, overdue, upcoming, pastDone } = classifyHomeworks(
    homeworks,
    today,
    doneIds
  );
  const todayDoneCount = todayHws.filter((h) => doneIds.has(h.id)).length;
  const latest = submissions[0];
  const failed = submissions.filter((s) => s.syncStatus === 'failed' || s.syncStatus === 'pending');
  const replies = submissions.filter((s) => s.teacherReply).slice(0, 3);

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
          <button type="button" className="btn btn-secondary" onClick={onBack}>
            ← 과목 선택
          </button>
          <h2>
            <span aria-hidden="true">{subject.icon}</span> {subject.name}
          </h2>
        </div>
      </div>

      <div className="detail-layout">
        <div>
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
                <label htmlFor="memo-area">📝 수업 전 질문 &amp; 막힌 지점 메모</label>
              </h3>
            </div>
            <textarea
              id="memo-area"
              className="memo-area"
              value={memo}
              onChange={(e) => onMemoChange(e.target.value)}
              placeholder="예: 수학의 바이블 p.84 유제 3번 - 치환까지는 했는데 범위 설정에서 막혔습니다."
            />
          </div>

          {replies.length > 0 && (
            <div className="section-card">
              <div className="section-head">
                <h3>💬 선생님 답변</h3>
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
                    <p className="reply-answer">A. {s.teacherReply}</p>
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

            {groups.map((group) => (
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
                <h4>📮 오늘의 숙제 체크리스트 제출하기</h4>
                <p>
                  {latest
                    ? `최근 제출: ${formatDateTime(latest.submittedAt)}`
                    : '체크를 마쳤다면 선생님께 오늘의 학습 결과를 제출하세요.'}
                </p>
                {failed.length > 0 && (
                  <p className="submit-warning">
                    ⚠️ 서버로 전송되지 않은 제출이 {failed.length}건 있어요.
                  </p>
                )}
              </div>
              <div className="submit-actions">
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={onSubmit}
                  disabled={submitting}
                >
                  {submitting ? '제출 중...' : '제출하기'}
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
