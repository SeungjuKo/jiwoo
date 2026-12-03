import { useMemo } from 'react';
import { SUBJECTS } from '../../data/checklists';
import { computeDDay, formatDateTime, formatKoreanDate, formatStudyMinutes } from '../../lib/date';
import { countGroupChecked } from '../../lib/checklist';
import { classifyHomeworks } from '../../lib/homework';
import {
  buildDailyStats,
  collectActiveDates,
  computeStreak,
  summarizeDailyStats,
} from '../../lib/stats';
import Avatar from '../Avatar';
import { CalendarIcon } from '../Icons';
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
  onEditProfile,
  onOpenSubject,
  onNavigate,
}) {
  const { today: todayHws, overdue } = useMemo(
    () => classifyHomeworks(homeworks, today, doneIds),
    [homeworks, today, doneIds]
  );
  const todayDone = todayHws.filter((h) => doneIds.has(h.id)).length;
  const todayPct = todayHws.length > 0 ? Math.round((todayDone / todayHws.length) * 100) : 0;

  const daily = useMemo(
    () => buildDailyStats({ todayIso: today, days: 7, homeworks, doneIds, submissions }),
    [today, homeworks, doneIds, submissions]
  );
  const summary = summarizeDailyStats(daily);
  const streak = useMemo(
    () => computeStreak(collectActiveDates(submissions, homeworks, doneIds), today),
    [submissions, homeworks, doneIds, today]
  );
  const weeklyStudyMinutes = useMemo(() => {
    const start = daily[0]?.date || today;
    return submissions
      .filter((s) => s.date >= start && s.date <= today)
      .reduce((acc, s) => acc + (Number(s.studyMinutes) || 0), 0);
  }, [submissions, daily, today]);

  const recentReplies = submissions.filter((s) => s.teacherReply).slice(0, 3);
  const dDay = nextLesson?.date ? computeDDay(nextLesson.date, today) : null;

  return (
    <section>
      {dDay && dDay.days >= 0 && (
        <div className="lesson-banner">
          <div className="lesson-banner-left">
            <span className="dday-pill">{dDay.label}</span>
            <div>
              <strong className="lesson-title">
                <CalendarIcon width={14} height={14} />
                다음 수업 · {formatKoreanDate(nextLesson.date)}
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
            질문할 문제 정리
          </button>
        </div>
      )}

      <div className="hero-banner">
        <div className="hero-profile-row">
          <button
            type="button"
            className="hero-avatar-btn"
            onClick={onEditProfile}
            title="프로필 사진 변경"
            aria-label="프로필 사진 변경"
          >
            <Avatar src={profile.avatarUrl} name={profile.name} size={68} />
          </button>
          <div className="hero-left">
            <div className="hero-date">{formatKoreanDate(today)}</div>
            <h2>안녕, {profile.nickname}님</h2>
            <div className="hero-meta-line">
              <span>
                연속 학습 <strong>{streak}일째</strong>
              </span>
              {weeklyStudyMinutes > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>
                    이번 주 <strong>{formatStudyMinutes(weeklyStudyMinutes)}</strong>
                  </span>
                </>
              )}
              {overdue.length > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="overdue-text">밀린 숙제 {overdue.length}개</span>
                </>
              )}
            </div>
            {notificationPermission === 'default' && (
              <button type="button" className="link-btn" onClick={onEnableNotifications}>
                새 숙제 알림 켜기
              </button>
            )}
          </div>
        </div>

        <div className="overall-stat">
          <div>
            <div className="stat-caption">오늘의 숙제</div>
            <div className="stat-num">
              {todayDone} <span className="stat-denom">/ {todayHws.length}</span>
            </div>
          </div>
          <div
            className="donut-ring"
            style={{ '--pct': `${todayPct}%` }}
            aria-label={`오늘 숙제 달성률 ${todayPct}%`}
          >
            <span>{todayPct}%</span>
          </div>
        </div>
      </div>

      <div className="section-label-row">
        <span className="section-kicker">과목별 오늘의 학습</span>
      </div>

      <div className="subject-grid">
        {SUBJECTS.map((subj) => {
          const subjToday = todayHws.filter((h) => h.subject === subj.id);
          const subjOverdue = overdue.filter((h) => h.subject === subj.id).length;
          const pending = subjToday.filter((h) => !doneIds.has(h.id)).length;

          let badgeClass = 'hw-badge';
          let badgeText = '숙제 없음';
          if (subjToday.length > 0 && pending > 0) {
            badgeClass += ' has-pending';
            badgeText = `${pending}개 남음`;
          } else if (subjToday.length > 0) {
            badgeClass += ' all-done';
            badgeText = '완료';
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
                <span className="subject-dot" aria-hidden="true" />
                <span className={badgeClass}>{badgeText}</span>
              </div>
              <div>
                <div className="subject-name">{subj.shortName || subj.name}</div>
                <div className="subject-sub">{subj.desc}</div>
              </div>
              <div className="subject-foot">
                <span>
                  체크 {checkedCl}/{totalCl}
                </span>
                {subjOverdue > 0 && <span className="overdue-text">밀림 {subjOverdue}</span>}
              </div>
            </button>
          );
        })}
      </div>

      <div className="dashboard-lower">
        <StudyStats streak={streak} summary={summary} daily={daily} />

        <div className="section-card">
          <div className="section-head">
            <h3>선생님 답변</h3>
            {submissions.length > 0 && (
              <button
                type="button"
                className="reset-btn"
                onClick={() => onNavigate('/history')}
              >
                전체 기록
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
