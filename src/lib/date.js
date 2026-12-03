const DAY_NAMES = ['일', '월', '화', '수', '목', '금', '토'];

/** Date 객체를 로컬 기준 'YYYY-MM-DD' 문자열로 변환 */
export function toISODate(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** 학습 하루 기준 시각(새벽 4시). 00:00~03:59는 전날 학습으로 간주한다. */
export const STUDY_DAY_CUTOFF_HOUR = 4;

/** 학습 기준 오늘 날짜('YYYY-MM-DD') */
export function getTodayISO(now = new Date()) {
  const shifted = new Date(now.getTime() - STUDY_DAY_CUTOFF_HOUR * 60 * 60 * 1000);
  return toISODate(shifted);
}

export function parseISODate(isoStr) {
  const [y, m, d] = isoStr.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function isValidISODate(value) {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value);
}

/** isoStr 기준으로 days 만큼 더한 날짜 (음수 가능) */
export function addDays(isoStr, days) {
  const date = parseISODate(isoStr);
  date.setDate(date.getDate() + days);
  return toISODate(date);
}

/** endIso를 마지막 날로 하는 최근 count일 배열 (오래된 날짜 → 최신 날짜) */
export function getRecentDates(endIso, count) {
  return Array.from({ length: count }, (_, i) => addDays(endIso, i - (count - 1)));
}

export function formatKoreanDate(isoStr) {
  if (!isValidISODate(isoStr)) return '';
  const [y, m, d] = isoStr.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  return `${y}년 ${m}월 ${d}일 (${DAY_NAMES[date.getDay()]})`;
}

export function formatShortDate(isoStr) {
  if (!isValidISODate(isoStr)) return '';
  const date = parseISODate(isoStr);
  return `${date.getMonth() + 1}/${date.getDate()}(${DAY_NAMES[date.getDay()]})`;
}

export function formatDateTime(isoDateTime) {
  if (!isoDateTime) return '';
  const dt = new Date(isoDateTime);
  if (Number.isNaN(dt.getTime())) return '';
  const m = dt.getMonth() + 1;
  const d = dt.getDate();
  const hh = String(dt.getHours()).padStart(2, '0');
  const mm = String(dt.getMinutes()).padStart(2, '0');
  return `${m}월 ${d}일 ${hh}:${mm}`;
}

/**
 * 다음 수업 날짜('YYYY-MM-DD')와 오늘 날짜 사이의 D-Day 문자열 계산.
 * @returns {{ days: number, label: string } | null}
 */
export function computeDDay(targetIso, todayIso) {
  if (!isValidISODate(targetIso) || !isValidISODate(todayIso)) return null;
  const target = parseISODate(targetIso);
  const today = parseISODate(todayIso);
  const diff = Math.round((target.getTime() - today.getTime()) / (24 * 60 * 60 * 1000));
  if (diff === 0) return { days: 0, label: 'D-DAY' };
  if (diff > 0) return { days: diff, label: `D-${diff}` };
  return { days: diff, label: `D+${Math.abs(diff)}` };
}

/** 분 단위 공부 시간을 읽기 쉽게 변환 (예: 85 -> '1시간 25분') */
export function formatStudyMinutes(minutes) {
  const m = Math.max(0, Math.round(Number(minutes) || 0));
  if (m === 0) return '0분';
  const h = Math.floor(m / 60);
  const rem = m % 60;
  if (h === 0) return `${rem}분`;
  return rem > 0 ? `${h}시간 ${rem}분` : `${h}시간`;
}
