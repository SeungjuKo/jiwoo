import { useMemo, useState } from 'react';
import { ChevronLeftIcon, ChevronRightIcon } from '../Icons';

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];

/** 월간 학습 캘린더 (제출일 세이지 점 · 수업일 코랄 점 · 날짜 클릭 필터) */
export default function StudyCalendar({
  today,
  submissions,
  lessonLogs = [],
  selectedDate,
  onSelectDate,
}) {
  const [initY, initM] = today.split('-').map(Number);
  const [year, setYear] = useState(initY);
  const [month, setMonth] = useState(initM); // 1..12

  const subDates = useMemo(() => new Set(submissions.map((s) => s.date)), [submissions]);
  const lessonDates = useMemo(() => new Set(lessonLogs.map((l) => l.date)), [lessonLogs]);

  const cells = useMemo(() => {
    const firstDay = new Date(year, month - 1, 1).getDay();
    const daysInMonth = new Date(year, month, 0).getDate();
    const list = [];
    for (let i = 0; i < firstDay; i += 1) list.push(null);
    for (let d = 1; d <= daysInMonth; d += 1) {
      const iso = `${year}-${String(month).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      list.push({ day: d, iso });
    }
    return list;
  }, [year, month]);

  const moveMonth = (delta) => {
    const dt = new Date(year, month - 1 + delta, 1);
    setYear(dt.getFullYear());
    setMonth(dt.getMonth() + 1);
  };

  return (
    <div className="section-card calendar-card">
      <div className="calendar-head">
        <button
          type="button"
          className="icon-chip"
          aria-label="이전 달"
          onClick={() => moveMonth(-1)}
        >
          <ChevronLeftIcon width={15} height={15} />
        </button>
        <div className="calendar-month-title">
          {year}년 {month}월
        </div>
        <button
          type="button"
          className="icon-chip"
          aria-label="다음 달"
          onClick={() => moveMonth(1)}
        >
          <ChevronRightIcon width={15} height={15} />
        </button>
      </div>

      <div className="calendar-weekdays">
        {WEEKDAYS.map((w) => (
          <span key={w}>{w}</span>
        ))}
      </div>

      <div className="calendar-grid">
        {cells.map((cell, idx) => {
          if (!cell) return <span key={`empty-${idx}`} className="calendar-empty" />;
          const hasSub = subDates.has(cell.iso);
          const hasLesson = lessonDates.has(cell.iso);
          const isToday = cell.iso === today;
          const isSelected = cell.iso === selectedDate;
          return (
            <button
              key={cell.iso}
              type="button"
              className={`calendar-cell ${isToday ? 'today' : ''} ${isSelected ? 'selected' : ''}`}
              onClick={() => onSelectDate(isSelected ? '' : cell.iso)}
            >
              <span className="calendar-day-num">{cell.day}</span>
              <span className="calendar-dots" aria-hidden="true">
                {hasSub && <span className="cal-dot sub" />}
                {hasLesson && <span className="cal-dot lesson" />}
              </span>
            </button>
          );
        })}
      </div>

      <div className="calendar-legend">
        <span>
          <span className="cal-dot sub" /> 학습 제출
        </span>
        <span>
          <span className="cal-dot lesson" /> 수업 일지
        </span>
        {selectedDate && (
          <button type="button" className="link-btn" style={{ marginTop: 0 }} onClick={() => onSelectDate('')}>
            전체 날짜 보기
          </button>
        )}
      </div>
    </div>
  );
}
