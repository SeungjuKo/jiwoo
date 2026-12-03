const DAY_NAMES = ['일', '월', '화', '수', '목', '금', '토'];

/** Date 객체를 로컬 기준 'YYYY-MM-DD' 문자열로 변환 */
export function toISODate(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getTodayISO() {
  return toISODate(new Date());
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
