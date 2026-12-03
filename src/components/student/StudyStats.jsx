import { formatShortDate } from '../../lib/date';

/** 최근 7일 학습 통계 (연속 학습일, 완료율, 날짜별 막대) */
export default function StudyStats({ streak, summary, daily }) {
  return (
    <div className="section-card stats-card">
      <div className="section-head">
        <h3>📈 나의 학습 기록</h3>
        <span className="cl-count">최근 7일</span>
      </div>
      <div className="stats-tiles">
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
          <span className="stat-label">제출한 날</span>
          <strong className="stat-value">{summary.submittedDays}일</strong>
          <span className="stat-sub">7일 중</span>
        </div>
      </div>
      <ol className="day-bars" aria-label="최근 7일 날짜별 숙제 완료 현황">
        {daily.map((d) => {
          const pct = d.total > 0 ? Math.round((d.done / d.total) * 100) : 0;
          return (
            <li
              key={d.date}
              className="day-bar"
              aria-label={`${formatShortDate(d.date)} 숙제 ${d.done}/${d.total} 완료${
                d.submitted ? ', 제출함' : ''
              }`}
            >
              <div className="day-bar-track">
                <div
                  className={`day-bar-fill ${pct === 100 ? 'complete' : ''}`}
                  style={{ height: `${d.total > 0 ? Math.max(pct, 6) : 0}%` }}
                />
              </div>
              <span className="day-bar-label">{formatShortDate(d.date)}</span>
              <span className="day-bar-mark" aria-hidden="true">
                {d.submitted ? '📮' : '·'}
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
