import { useMemo } from 'react';
import { SUBJECTS } from '../../data/checklists';
import { computeDDay, formatDateTime, formatKoreanDate } from '../../lib/date';
import { countGroupChecked } from '../../lib/checklist';
import { classifyHomeworks } from '../../lib/homework';
import {
  buildDailyStats,
  collectActiveDates,
  computeStreak,
  summarizeDailyStats,
} from '../../lib/stats';
import StudyStats from './StudyStats';

export default function StudentDashboard({
  profile,
  today,
  homeworks,
  doneIds,
  checklistTemplates,
  todayChecklist,
  submissions,
  nextLesson,
  notificationPermission,
  onEnableNotifications,
  onOpenSubject,
  onNavigate,
}) {
  const { today: todayHws, overdue } = useMemo(
    () => classifyHomeworks(homeworks, today, doneIds),
    [homeworks, today, doneIds]
  );
  const todayDone = todayHws.filter((h) => doneIds.has(h.id)).length;

  const daily = useMemo(
    () => buildDailyStats({ todayIso: today, days: 7, homeworks, doneIds, submissions }),
    [today, homeworks, doneIds, submissions]
  );
  const summary = summarizeDailyStats(daily);
  const streak = useMemo(
    () => computeStreak(collectActiveDates(submissions, homeworks, doneIds), today),
    [submissions, homeworks, doneIds, today]
  );

  const recentReplies = submissions.filter((s) => s.teacherReply).slice(0, 3);
  const dDay = nextLesson?.date ? computeDDay(nextLesson.date, today) : null;

  return (
    <section>
      {dDay && dDay.days >= 0 && (
        <div className="lesson-banner">
          <div className="lesson-banner-left">
            <span className="dday-pill">{dDay.label}</span>
            <div>
              <strong>
                다음 수업: {formatKoreanDate(nextLesson.date)}
                {nextLesson.time ? ` ${nextLesson.time}` : ''}
              </strong>
              {nextLesson.note && <p className="lesson-note">{nextLesson.note}</p>}
            </div>
          </div>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => onNavigate('/problems')}
          >
            ⭐ 질문할 문제 정리하기
          </button>
        </div>
      )}

      <div className="hero-banner">
        <div>
          <h2>{profile.nickname}님, 오늘의 과목별 숙제를 확인해 보세요!</h2>
          <div className="hero-date">오늘 날짜: {formatKoreanDate(today)}</div>
          {notificationPermission === 'default' && (
            <button type="button" className="link-btn" onClick={onEnableNotifications}>
              🔔 새 숙제 알림 켜기
            </button>
          )}
        </div>
        <div className="overall-stat">
          <div>
            <div className="stat-caption">오늘 숙제 완료</div>
            <div className="stat-num">
              {todayDone} / {todayHws.length}
            </div>
          </div>
          {overdue.length > 0 && (
            <div className="overdue-pill" title="지난 날짜의 미완료 숙제">
              밀린 숙제 {overdue.length}개
            </div>
          )}
        </div>
      </div>

      <div className="subject-grid">
        {SUBJECTS.map((subj) => {
          const subjToday = todayHws.filter((h) => h.subject === subj.id);
          const subjOverdue = overdue.filter((h) => h.subject === subj.id).length;
          const pending = subjToday.filter((h) => !doneIds.has(h.id)).length;

          let badgeClass = 'hw-badge';
          let badgeText = '오늘 숙제 없음';
          if (subjToday.length > 0 && pending > 0) {
            badgeClass += ' has-pending';
            badgeText = `남은 숙제 ${pending}개`;
          } else if (subjToday.length > 0) {
            badgeClass += ' all-done';
            badgeText = '오늘 숙제 완료!';
          }

          const groups = checklistTemplates[subj.id] || [];
          const totalCl = groups.reduce((acc, g) => acc + g.items.length, 0);
          const checkedCl = groups.reduce((acc, g) => acc + countGroupChecked(g, todayChecklist), 0);

          return (
            <button
              key={subj.id}
              type="button"
              className="subject-card"
              style={{ '--subject-color': subj.color, '--subject-soft': subj.soft }}
              onClick={() => onOpenSubject(subj.id)}
            >
              <div className="subject-top">
                <div className="subject-icon" aria-hidden="true">
                  {subj.icon}
                </div>
                <span className={badgeClass}>{badgeText}</span>
              </div>
              <div>
                <div className="subject-name">{subj.name}</div>
                <div className="subject-sub">{subj.desc}</div>
              </div>
              <div className="subject-foot">
                <span>
                  체크리스트 {checkedCl} / {totalCl} 완료
                </span>
                {subjOverdue > 0 && <span className="overdue-text">밀린 숙제 {subjOverdue}</span>}
              </div>
            </button>
          );
        })}
      </div>

      <div className="dashboard-lower">
        <StudyStats streak={streak} summary={summary} daily={daily} />

        <div className="section-card">
          <div className="section-head">
            <h3>💬 선생님 답변</h3>
            {submissions.length > 0 && (
              <button
                type="button"
                className="reset-btn"
                onClick={() => onNavigate('/history')}
              >
                전체 기록 보기
              </button>
            )}
          </div>
          {recentReplies.length === 0 ? (
            <div className="empty-box">
              아직 받은 답변이 없어요.
              <br />
              제출할 때 질문 메모나 풀이 사진을 남기면 선생님이 답변해 주실 거예요.
            </div>
          ) : (
            <ul className="reply-list">
              {recentReplies.map((s) => (
                <li key={s.id} className="reply-item">
                  <div className="reply-meta">
                    <span className="hw-tag">{s.subjectName}</span>
                    <span className="hw-date-tag">
                      {formatDateTime(s.teacherRepliedAt || s.submittedAt)}
                    </span>
                  </div>
                  {s.memo && <p className="reply-question">Q. {s.memo}</p>}
                  <p className="reply-answer">A. {s.teacherReply}</p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}
