import { useMemo } from 'react';
import { formatDateTime } from '../../lib/date';
import {
  buildDailyStats,
  collectActiveDates,
  computeStreak,
  summarizeDailyStats,
} from '../../lib/stats';

import { KeyIcon } from '../Icons';

/** 학생별 학습 현황 요약 (교사용) */
export default function StudentOverview({
  teacherId,
  students,
  submissions,
  progress,
  homeworks,
  today,
  onSelectStudent,
  onOpenReport,
  onResetPassword,
}) {
  const rows = useMemo(() => {
    const map = new Map();
    const ensure = (key, name, nickname) => {
      if (!key || key === teacherId) return null;
      if (!map.has(key)) map.set(key, { key, name, nickname, subs: [], doneIds: new Set() });
      return map.get(key);
    };

    (students || []).forEach((st) => ensure(st.id, st.name, st.nickname));
    submissions.forEach((s) => {
      const key = s.studentId || `${s.studentName}::${s.studentNickname}`;
      ensure(key, s.studentName, s.studentNickname)?.subs.push(s);
    });
    progress.forEach((p) => {
      const st = ensure(p.studentKey, p.studentName, p.studentNickname);
      if (st && p.done) st.doneIds.add(p.homeworkId);
    });

    return [...map.values()].map((st) => {
      const targetHws = homeworks.filter(
        (h) => !h.targetStudentId || h.targetStudentId === st.key
      );
      const daily = buildDailyStats({
        todayIso: today,
        days: 7,
        homeworks: targetHws,
        doneIds: st.doneIds,
        submissions: st.subs,
      });
      return {
        ...st,
        summary: summarizeDailyStats(daily),
        streak: computeStreak(collectActiveDates(st.subs, targetHws, st.doneIds), today),
        lastSubmittedAt: st.subs[0]?.submittedAt || null,
        unread: st.subs.filter((s) => !s.readAt).length,
      };
    });
  }, [teacherId, students, submissions, progress, homeworks, today]);

  return (
    <div className="section-card">
      <div className="section-head">
        <h3>👥 학생별 학습 현황</h3>
        <span className="cl-count">최근 7일 기준</span>
      </div>
      {rows.length === 0 ? (
        <div className="empty-box">아직 가입하거나 학습 기록이 있는 학생이 없습니다.</div>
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
                    <div className="row-actions">
                      <button
                        type="button"
                        className="reset-btn"
                        onClick={() => onSelectStudent(r.key)}
                      >
                        제출 내역
                      </button>
                      <button
                        type="button"
                        className="reset-btn"
                        onClick={() => onOpenReport(r)}
                      >
                        주간 리포트
                      </button>
                      {onResetPassword && (
                        <button
                          type="button"
                          className="reset-btn"
                          title="임시 비밀번호로 초기화"
                          onClick={() => onResetPassword(r)}
                        >
                          <KeyIcon width={13} height={13} /> 비번 초기화
                        </button>
                      )}
                    </div>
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
