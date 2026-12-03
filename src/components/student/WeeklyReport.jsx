import { useMemo, useState } from 'react';
import { SUBJECTS } from '../../data/checklists';
import { addDays, formatKoreanDate, formatShortDate, formatStudyMinutes } from '../../lib/date';
import { createSharedReportUrl } from '../../lib/sharedReport';
import {
  buildDailyStats,
  collectActiveDates,
  computeStreak,
  summarizeDailyStats,
} from '../../lib/stats';
import { ChevronLeftIcon, PrinterIcon, ShareIcon } from '../Icons';
import ExamTracker from './ExamTracker';

/** 최근 7일 주간 학습 리포트 + 시험·성적 추이 + 학부모 공유 링크 */
export default function WeeklyReport({
  studentId,
  studentName,
  studentNickname,
  today,
  homeworks,
  doneIds,
  submissions,
  problems,
  lessonLogs = [],
  examRecords = [],
  readOnlyExams = false,
  onAddExam,
  onDeleteExam,
  onBack,
  onCopySummary,
  onNotify,
}) {
  const [subTab, setSubTab] = useState('weekly');
  const [sharing, setSharing] = useState(false);
  const startDate = addDays(today, -6);

  const weeklySubs = useMemo(
    () => submissions.filter((s) => s.date >= startDate && s.date <= today),
    [submissions, startDate, today]
  );

  const weeklyLessons = useMemo(
    () => lessonLogs.filter((l) => l.date >= startDate && l.date <= today),
    [lessonLogs, startDate, today]
  );

  const daily = useMemo(
    () => buildDailyStats({ todayIso: today, days: 7, homeworks, doneIds, submissions }),
    [today, homeworks, doneIds, submissions]
  );
  const summary = summarizeDailyStats(daily);
  const streak = useMemo(
    () => computeStreak(collectActiveDates(submissions, homeworks, doneIds), today),
    [submissions, homeworks, doneIds, today]
  );

  const totalStudyMinutes = useMemo(
    () => weeklySubs.reduce((acc, s) => acc + (Number(s.studyMinutes) || 0), 0),
    [weeklySubs]
  );

  const checklistAvg = useMemo(() => {
    let checked = 0;
    let total = 0;
    weeklySubs.forEach((s) => {
      (s.checklistSummary || []).forEach((g) => {
        checked += g.checkedCount || 0;
        total += g.totalCount || 0;
      });
    });
    return total > 0 ? Math.round((checked / total) * 100) : 0;
  }, [weeklySubs]);

  const resolvedThisWeek = problems.filter(
    (p) => p.resolved && p.resolvedAt && p.resolvedAt.slice(0, 10) >= startDate
  ).length;
  const remainingProblems = problems.filter((p) => !p.resolved).length;

  const buildPlainText = () => {
    const lines = [
      `[주간 학습 리포트]`,
      `학생: ${studentName} (${studentNickname})`,
      `기간: ${formatKoreanDate(startDate)} ~ ${formatKoreanDate(today)}`,
      `- 연속 학습일: ${streak}일`,
      `- 주간 숙제 완료율: ${summary.rate}% (${summary.done}/${summary.total})`,
      `- 체크리스트 평균 달성률: ${checklistAvg}% (총 ${weeklySubs.length}건 제출)`,
      `- 기록된 공부 시간: ${formatStudyMinutes(totalStudyMinutes)}`,
      `- 이번 주 해결한 별표·세모 문제: ${resolvedThisWeek}개 (남은 문제 ${remainingProblems}개)`,
    ];
    if (weeklyLessons.length > 0) {
      lines.push('', '[수업 진도 및 피드백]');
      weeklyLessons.forEach((l) => {
        const subj = SUBJECTS.find((s) => s.id === l.subjectId)?.name || l.subjectId;
        lines.push(`• ${l.date} ${subj} (이해도: ${l.understanding}) - ${l.progressText}`);
        if (l.feedback) lines.push(`  피드백: ${l.feedback}`);
        if (l.nextGoal) lines.push(`  다음 목표: ${l.nextGoal}`);
      });
    }
    const qa = weeklySubs.filter((s) => s.memo || s.teacherReply);
    if (qa.length > 0) {
      lines.push('', '[질문 & 선생님 답변]');
      qa.forEach((s) => {
        lines.push(`• ${s.subjectName} (${s.date})`);
        if (s.memo) lines.push(`  Q: ${s.memo}`);
        if (s.teacherReply) lines.push(`  A: ${s.teacherReply}`);
      });
    }
    return lines.join('\n');
  };

  const handleShareParentLink = async () => {
    if (sharing) return;
    setSharing(true);
    try {
      const payload = {
        startDate,
        today,
        streak,
        totalStudyMinutes,
        summary,
        checklistAvg,
        weeklySubsCount: weeklySubs.length,
        resolvedThisWeek,
        remainingProblems,
        daily,
        lessons: weeklyLessons.map((l) => ({
          date: l.date,
          subjectId: l.subjectId,
          understanding: l.understanding,
          progressText: l.progressText,
          feedback: l.feedback,
          nextGoal: l.nextGoal,
        })),
        qa: weeklySubs
          .filter((s) => s.memo || s.teacherReply)
          .map((s) => ({
            date: s.date,
            subjectName: s.subjectName,
            memo: s.memo,
            teacherReply: s.teacherReply,
          })),
      };
      const url = await createSharedReportUrl({
        studentId,
        studentName,
        studentNickname,
        payload,
      });
      await navigator.clipboard.writeText(url);
      onNotify?.('학부모 공유용 리포트 링크가 복사되었습니다!');
    } catch {
      onNotify?.('공유 링크를 생성하지 못했습니다.');
    } finally {
      setSharing(false);
    }
  };

  return (
    <section>
      <div className="detail-header no-print">
        <div className="detail-title-wrap">
          <button type="button" className="btn btn-secondary btn-sm" onClick={onBack}>
            <ChevronLeftIcon width={16} height={16} /> 돌아가기
          </button>
          <h2>리포트 &amp; 성적</h2>
        </div>

        <div className="mode-switch" role="tablist" aria-label="리포트 탭">
          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'weekly'}
            className={`mode-btn ${subTab === 'weekly' ? 'active' : ''}`}
            onClick={() => setSubTab('weekly')}
          >
            주간 리포트
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'exams'}
            className={`mode-btn ${subTab === 'exams' ? 'active' : ''}`}
            onClick={() => setSubTab('exams')}
          >
            시험 · 성적 ({examRecords.length})
          </button>
        </div>
      </div>

      {subTab === 'exams' ? (
        <ExamTracker
          exams={examRecords}
          today={today}
          readOnly={readOnlyExams}
          onAdd={onAddExam}
          onDelete={onDeleteExam}
        />
      ) : (
        <>
          <div className="report-action-bar no-print">
            <button
              type="button"
              className="btn btn-primary btn-sm"
              disabled={sharing}
              onClick={handleShareParentLink}
            >
              <ShareIcon width={15} height={15} />
              {sharing ? '링크 생성 중...' : '학부모 공유 링크 복사'}
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => onCopySummary(buildPlainText())}
            >
              요약 텍스트 복사
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => window.print()}
            >
              <PrinterIcon width={15} height={15} /> 인쇄 / PDF
            </button>
          </div>

          <article className="section-card report-sheet">
            <div className="report-head">
              <div className="brand-kicker">WEEKLY STUDY REPORT</div>
              <h1>
                {studentName} ({studentNickname}) 주간 학습 리포트
              </h1>
              <p className="hero-date">
                기간: {formatKoreanDate(startDate)} ~ {formatKoreanDate(today)}
              </p>
            </div>

            <div className="stats-tiles report-tiles">
              <div className="stat-tile">
                <span className="stat-label">연속 학습</span>
                <strong className="stat-value">{streak}일</strong>
                <span className="stat-sub">{formatStudyMinutes(totalStudyMinutes)}</span>
              </div>
              <div className="stat-tile">
                <span className="stat-label">숙제 완료율</span>
                <strong className="stat-value">
                  {summary.total > 0 ? `${summary.rate}%` : '-'}
                </strong>
                <span className="stat-sub">
                  {summary.done} / {summary.total}개
                </span>
              </div>
              <div className="stat-tile">
                <span className="stat-label">체크리스트 달성률</span>
                <strong className="stat-value">
                  {weeklySubs.length > 0 ? `${checklistAvg}%` : '-'}
                </strong>
                <span className="stat-sub">제출 {weeklySubs.length}건</span>
              </div>
              <div className="stat-tile">
                <span className="stat-label">별표·세모 해결</span>
                <strong className="stat-value">{resolvedThisWeek}개</strong>
                <span className="stat-sub">남은 문제 {remainingProblems}개</span>
              </div>
            </div>

            {weeklyLessons.length > 0 && (
              <div className="report-section">
                <h3>이번 주 수업 진도 &amp; 선생님 일지</h3>
                <ul className="reply-list">
                  {weeklyLessons.map((l) => {
                    const subj = SUBJECTS.find((s) => s.id === l.subjectId)?.name || l.subjectId;
                    return (
                      <li key={l.id} className="reply-item">
                        <div className="reply-meta">
                          <div>
                            <span className="hw-tag">{subj}</span>{' '}
                            <span className="hw-flag upcoming">이해도: {l.understanding}</span>
                          </div>
                          <span className="hw-date-tag">{formatKoreanDate(l.date)}</span>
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

            <div className="report-section">
              <h3>날짜별 완료 현황</h3>
              <div className="table-wrap">
                <table className="overview-table">
                  <thead>
                    <tr>
                      <th>날짜</th>
                      <th>숙제 완료</th>
                      <th>체크리스트 제출</th>
                    </tr>
                  </thead>
                  <tbody>
                    {daily.map((d) => (
                      <tr key={d.date}>
                        <td>{formatShortDate(d.date)}</td>
                        <td>
                          {d.total > 0
                            ? `${d.done} / ${d.total} (${Math.round((d.done / d.total) * 100)}%)`
                            : '숙제 없음'}
                        </td>
                        <td>{d.submitted ? '제출 완료' : '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="report-section">
              <h3>이번 주 질문 &amp; 선생님 답변</h3>
              {weeklySubs.filter((s) => s.memo || s.teacherReply).length === 0 ? (
                <div className="empty-box">이번 주 기록된 질문이나 답변이 없습니다.</div>
              ) : (
                <ul className="reply-list">
                  {weeklySubs
                    .filter((s) => s.memo || s.teacherReply)
                    .map((s) => (
                      <li key={s.id} className="reply-item">
                        <div className="reply-meta">
                          <span className="hw-tag">{s.subjectName}</span>
                          <span className="hw-date-tag">{formatKoreanDate(s.date)}</span>
                        </div>
                        {s.memo && <p className="reply-question">Q. {s.memo}</p>}
                        {s.teacherReply && <p className="reply-answer">A. {s.teacherReply}</p>}
                      </li>
                    ))}
                </ul>
              )}
            </div>
          </article>
        </>
      )}
    </section>
  );
}
