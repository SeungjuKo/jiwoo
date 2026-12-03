import { useEffect, useState } from 'react';
import { SUBJECTS } from '../../data/checklists';
import { formatKoreanDate, formatShortDate, formatStudyMinutes } from '../../lib/date';
import { loadSharedReport } from '../../lib/sharedReport';

/** 학부모 공유용 비로그인 읽기 전용 주간 학습 리포트 페이지 */
export default function SharedReportView({ reportId }) {
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    loadSharedReport(reportId)
      .then((data) => {
        if (active) setReport(data);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [reportId]);

  if (loading) {
    return (
      <section className="onboarding-wrap">
        <div className="onboarding-card" style={{ textAlign: 'center' }}>
          <p style={{ marginBottom: 0 }}>주간 학습 리포트를 불러오는 중...</p>
        </div>
      </section>
    );
  }

  if (!report || !report.payload) {
    return (
      <section className="onboarding-wrap">
        <div className="onboarding-card" style={{ textAlign: 'center' }}>
          <h2>리포트를 찾을 수 없어요</h2>
          <p>링크가 만료되었거나 잘못된 주소입니다.</p>
          <a href="#/" className="btn btn-primary btn-block">
            홈으로 이동
          </a>
        </div>
      </section>
    );
  }

  const { studentName, studentNickname, payload } = report;
  const {
    startDate,
    today,
    streak = 0,
    totalStudyMinutes = 0,
    summary = { done: 0, total: 0, rate: 0 },
    checklistAvg = 0,
    weeklySubsCount = 0,
    resolvedThisWeek = 0,
    remainingProblems = 0,
    daily = [],
    lessons = [],
    qa = [],
  } = payload;

  return (
    <main className="container">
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
              {weeklySubsCount > 0 ? `${checklistAvg}%` : '-'}
            </strong>
            <span className="stat-sub">제출 {weeklySubsCount}건</span>
          </div>
          <div className="stat-tile">
            <span className="stat-label">별표·세모 해결</span>
            <strong className="stat-value">{resolvedThisWeek}개</strong>
            <span className="stat-sub">남은 문제 {remainingProblems}개</span>
          </div>
        </div>

        {lessons.length > 0 && (
          <div className="report-section">
            <h3>이번 주 수업 진도 &amp; 선생님 일지</h3>
            <ul className="reply-list">
              {lessons.map((l, idx) => {
                const subj = SUBJECTS.find((s) => s.id === l.subjectId)?.name || l.subjectId;
                return (
                  <li key={idx} className="reply-item">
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

        {qa.length > 0 && (
          <div className="report-section">
            <h3>이번 주 질문 &amp; 선생님 답변</h3>
            <ul className="reply-list">
              {qa.map((s, idx) => (
                <li key={idx} className="reply-item">
                  <div className="reply-meta">
                    <span className="hw-tag">{s.subjectName}</span>
                    <span className="hw-date-tag">{formatKoreanDate(s.date)}</span>
                  </div>
                  {s.memo && <p className="reply-question">Q. {s.memo}</p>}
                  {s.teacherReply && <p className="reply-answer">A. {s.teacherReply}</p>}
                </li>
              ))}
            </ul>
          </div>
        )}
      </article>
    </main>
  );
}
