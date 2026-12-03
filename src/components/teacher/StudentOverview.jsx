import { useMemo } from 'react';
import { TEACHER_NAME, TEACHER_NICKNAME } from '../../constants';
import { formatDateTime } from '../../lib/date';
import {
  buildDailyStats,
  collectActiveDates,
  computeStreak,
  summarizeDailyStats,
} from '../../lib/stats';

const TEACHER_KEY = `${TEACHER_NAME}::${TEACHER_NICKNAME}`;

/** 학생별 학습 현황 요약 (교사용) */
export default function StudentOverview({ submissions, progress, homeworks, today, onSelectStudent }) {
  const rows = useMemo(() => {
    const students = new Map();
    const ensure = (key, name, nickname) => {
      if (!key || key === TEACHER_KEY) return null;
      if (!students.has(key)) students.set(key, { key, name, nickname, subs: [], doneIds: new Set() });
      return students.get(key);
    };
    submissions.forEach((s) => {
      ensure(`${s.studentName}::${s.studentNickname}`, s.studentName, s.studentNickname)?.subs.push(s);
    });
    progress.forEach((p) => {
      const st = ensure(p.studentKey, p.studentName, p.studentNickname);
      if (st && p.done) st.doneIds.add(p.homeworkId);
    });

    return [...students.values()].map((st) => {
      const daily = buildDailyStats({
        todayIso: today,
        days: 7,
        homeworks,
        doneIds: st.doneIds,
        submissions: st.subs,
      });
      return {
        ...st,
        summary: summarizeDailyStats(daily),
        streak: computeStreak(collectActiveDates(st.subs, homeworks, st.doneIds), today),
        lastSubmittedAt: st.subs[0]?.submittedAt || null,
        unread: st.subs.filter((s) => !s.readAt).length,
      };
    });
  }, [submissions, progress, homeworks, today]);

  return (
    <div className="section-card">
      <div className="section-head">
        <h3>👥 학생별 학습 현황</h3>
        <span className="cl-count">최근 7일 기준</span>
      </div>
      {rows.length === 0 ? (
        <div className="empty-box">아직 학습 기록이 있는 학생이 없습니다.</div>
      ) : (
        <div className="table-wrap">
          <table className="overview-table">
            <thead>
              <tr>
                <th scope="col">학생</th>
                <th scope="col">연속 학습</th>
                <th scope="col">숙제 완료율</th>
                <th scope="col">제출한 날</th>
                <th scope="col">최근 제출</th>
                <th scope="col">안 읽음</th>
                <th scope="col">
                  <span className="sr-only">동작</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.key}>
                  <th scope="row">
                    {r.name} <span className="muted">({r.nickname})</span>
                  </th>
                  <td>🔥 {r.streak}일</td>
                  <td>
                    {r.summary.total > 0 ? `${r.summary.rate}%` : '-'}
                    <span className="muted">
                      {' '}
                      ({r.summary.done}/{r.summary.total})
                    </span>
                  </td>
                  <td>{r.summary.submittedDays} / 7일</td>
                  <td>{r.lastSubmittedAt ? formatDateTime(r.lastSubmittedAt) : '-'}</td>
                  <td>{r.unread > 0 ? <span className="unread-count">{r.unread}</span> : '-'}</td>
                  <td>
                    <button type="button" className="reset-btn" onClick={() => onSelectStudent(r.key)}>
                      제출 내역 보기
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
