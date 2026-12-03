import { useMemo } from 'react';
import { SCHOOL_NAME } from '../../constants';
import { addDays, formatKoreanDate, formatShortDate } from '../../lib/date';
import {
  buildDailyStats,
  collectActiveDates,
  computeStreak,
  summarizeDailyStats,
} from '../../lib/stats';

/** 최근 7일 주간 학습 리포트 (인쇄/PDF 저장 및 텍스트 요약 복사 지원) */
export default function WeeklyReport({
  studentName,
  studentNickname,
  today,
  homeworks,
  doneIds,
  submissions,
  problems,
  onBack,
  onCopySummary,
}) {
  const startDate = addDays(today, -6);

  const weeklySubs = useMemo(
    () => submissions.filter((s) => s.date >= startDate && s.date <= today),
    [submissions, startDate, today]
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
      `[${SCHOOL_NAME} 주간 학습 리포트]`,
      `학생: ${studentName} (${studentNickname})`,
      `기간: ${formatKoreanDate(startDate)} ~ ${formatKoreanDate(today)}`,
      `- 연속 학습일: ${streak}일`,
      `- 주간 숙제 완료율: ${summary.rate}% (${summary.done}/${summary.total})`,
      `- 체크리스트 평균 달성률: ${checklistAvg}% (총 ${weeklySubs.length}건 제출)`,
      `- 이번 주 해결한 별표·세모 문제: ${resolvedThisWeek}개 (남은 문제 ${remainingProblems}개)`,
    ];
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

  return (
    <section>
      <div className="detail-header no-print">
        <div className="detail-title-wrap">
          <button type="button" className="btn btn-secondary" onClick={onBack}>
            ← 돌아가기
          </button>
          <h2>📄 주간 학습 리포트</h2>
        </div>
        <div className="row-actions">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => onCopySummary(buildPlainText())}
          >
            📋 요약 텍스트 복사
          </button>
          <button type="button" className="btn btn-primary" onClick={() => window.print()}>
            🖨️ 인쇄 / PDF 저장
          </button>
        </div>
      </div>

      <article className="section-card report-sheet">
        <div className="report-head">
          <div>
            <span className="school-pill">{SCHOOL_NAME}</span>
            <h1>
              {studentName} ({studentNickname}) 주간 학습 리포트
            </h1>
            <p className="hero-date">
              기간: {formatKoreanDate(startDate)} ~ {formatKoreanDate(today)}
            </p>
          </div>
        </div>

        <div className="stats-tiles report-tiles">
          <div className="stat-tile">
            <span className="stat-label">연속 학습</span>
            <strong className="stat-value">🔥 {streak}일</strong>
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

        <div className="report-section">
          <h3>📅 날짜별 완료 현황</h3>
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
                      {d.total > 0 ? `${d.done} / ${d.total} (${Math.round((d.done / d.total) * 100)}%)` : '숙제 없음'}
                    </td>
                    <td>{d.submitted ? '✅ 제출 완료' : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="report-section">
          <h3>💬 이번 주 질문 &amp; 선생님 답변</h3>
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
    </section>
  );
}
