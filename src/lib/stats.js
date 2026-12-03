import { addDays, getRecentDates } from './date';

/**
 * 연속 학습일 계산.
 * 오늘 기록이 있으면 오늘부터, 없으면 어제부터 거꾸로 세어 끊기지 않은 날 수를 반환한다.
 * @param {Set<string>} activeDates 학습 기록이 있는 날짜('YYYY-MM-DD') 집합
 * @param {string} todayIso
 */
export function computeStreak(activeDates, todayIso) {
  let cursor = activeDates.has(todayIso) ? todayIso : addDays(todayIso, -1);
  let streak = 0;
  while (activeDates.has(cursor)) {
    streak += 1;
    cursor = addDays(cursor, -1);
  }
  return streak;
}

/**
 * 최근 N일 날짜별 숙제 완료 현황.
 * @param {object} params
 * @param {string} params.todayIso
 * @param {number} params.days
 * @param {Array<{id:string,date:string}>} params.homeworks
 * @param {Set<string>} params.doneIds 완료한 숙제 ID 집합
 * @param {Array<{date:string}>} params.submissions 해당 학생의 제출 내역
 */
export function buildDailyStats({ todayIso, days, homeworks, doneIds, submissions }) {
  const submittedDates = new Set(submissions.map((s) => s.date));
  return getRecentDates(todayIso, days).map((date) => {
    const dayHws = homeworks.filter((h) => h.date === date);
    const done = dayHws.filter((h) => doneIds.has(h.id)).length;
    return {
      date,
      total: dayHws.length,
      done,
      submitted: submittedDates.has(date),
    };
  });
}

/** 날짜별 현황 배열을 합산해 완료율(%)을 계산 */
export function summarizeDailyStats(daily) {
  const total = daily.reduce((acc, d) => acc + d.total, 0);
  const done = daily.reduce((acc, d) => acc + d.done, 0);
  return {
    total,
    done,
    rate: total > 0 ? Math.round((done / total) * 100) : 0,
    submittedDays: daily.filter((d) => d.submitted).length,
  };
}

/** 학생 활동 날짜 집합(제출일 + 완료한 숙제의 날짜) */
export function collectActiveDates(submissions, homeworks, doneIds) {
  const dates = new Set(submissions.map((s) => s.date));
  homeworks.forEach((h) => {
    if (doneIds.has(h.id)) dates.add(h.date);
  });
  return dates;
}
