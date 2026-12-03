import { SUBJECTS } from '../data/checklists';
import { isValidISODate } from './date';

const SUBJECT_IDS = new Set(SUBJECTS.map((s) => s.id));

/** UTF-8 문자열 → URL 공유용 base64 */
export function encodeSharePayload(value) {
  const bytes = new TextEncoder().encode(JSON.stringify(value));
  let binary = '';
  bytes.forEach((b) => {
    binary += String.fromCharCode(b);
  });
  return btoa(binary);
}

/** URL 공유용 base64 → 값 (실패 시 예외) */
export function decodeSharePayload(payload) {
  const binary = atob(payload);
  const bytes = Uint8Array.from(binary, (ch) => ch.charCodeAt(0));
  return JSON.parse(new TextDecoder().decode(bytes));
}

const isNonEmptyString = (v) => typeof v === 'string' && v.trim().length > 0;
const asString = (v, max = 2000) => (typeof v === 'string' ? v.slice(0, max) : '');
const asCount = (v) => (Number.isFinite(v) && v >= 0 ? Math.floor(v) : 0);

/** 공유 링크로 들어온 숙제 1건을 검증·정규화. 형식이 맞지 않으면 null */
export function sanitizeHomework(raw) {
  if (!raw || typeof raw !== 'object') return null;
  if (!isNonEmptyString(raw.id) || !isNonEmptyString(raw.title)) return null;
  if (!SUBJECT_IDS.has(raw.subject)) return null;
  if (!isValidISODate(raw.date)) return null;
  return {
    id: raw.id.slice(0, 120),
    subject: raw.subject,
    date: raw.date,
    category: asString(raw.category, 200),
    title: raw.title.slice(0, 200),
    description: asString(raw.description),
    createdAt: typeof raw.createdAt === 'string' ? raw.createdAt : new Date().toISOString(),
  };
}

/** 공유 링크로 들어온 제출 내역 1건을 검증·정규화. 형식이 맞지 않으면 null */
export function sanitizeSubmission(raw) {
  if (!raw || typeof raw !== 'object') return null;
  if (!isNonEmptyString(raw.id) || !isNonEmptyString(raw.studentName)) return null;
  if (!SUBJECT_IDS.has(raw.subjectId)) return null;
  if (!isValidISODate(raw.date)) return null;

  const homeworks = Array.isArray(raw.homeworks)
    ? raw.homeworks
        .filter((h) => h && typeof h === 'object')
        .map((h) => ({ title: asString(h.title, 200), done: !!h.done }))
    : [];

  const checklistSummary = Array.isArray(raw.checklistSummary)
    ? raw.checklistSummary
        .filter((g) => g && typeof g === 'object' && Array.isArray(g.items))
        .map((g) => ({
          title: asString(g.title, 200),
          checkedCount: asCount(g.checkedCount),
          totalCount: asCount(g.totalCount),
          items: g.items
            .filter((i) => i && typeof i === 'object')
            .map((i) => ({ text: asString(i.text, 500), checked: !!i.checked })),
        }))
    : [];

  return {
    id: raw.id.slice(0, 120),
    submittedAt: typeof raw.submittedAt === 'string' ? raw.submittedAt : new Date().toISOString(),
    date: raw.date,
    studentName: raw.studentName.slice(0, 50),
    studentNickname: asString(raw.studentNickname, 50),
    subjectId: raw.subjectId,
    subjectName: asString(raw.subjectName, 50),
    homeworkDoneCount: asCount(raw.homeworkDoneCount),
    homeworkTotalCount: asCount(raw.homeworkTotalCount),
    homeworks,
    checklistSummary,
    memo: asString(raw.memo),
    teacherReply: '',
    teacherRepliedAt: null,
    readAt: null,
    syncStatus: 'synced',
  };
}

/** 현재 URL의 ?hw= / ?sub= 파라미터를 읽어 검증된 데이터로 반환 */
export function readSharedParams(search) {
  const params = new URLSearchParams(search);
  const result = { homeworks: [], submission: null, hadParams: false };

  const hwParam = params.get('hw');
  if (hwParam) {
    result.hadParams = true;
    try {
      const decoded = decodeSharePayload(hwParam);
      if (Array.isArray(decoded)) {
        result.homeworks = decoded.map(sanitizeHomework).filter(Boolean);
      }
    } catch (e) {
      console.warn('공유 숙제 파싱 실패:', e);
    }
  }

  const subParam = params.get('sub');
  if (subParam) {
    result.hadParams = true;
    try {
      result.submission = sanitizeSubmission(decodeSharePayload(subParam));
    } catch (e) {
      console.warn('공유 제출 내역 파싱 실패:', e);
    }
  }

  return result;
}

export function buildShareUrl(key, value) {
  const baseUrl = window.location.href.split(/[?#]/)[0];
  return `${baseUrl}?${key}=${encodeURIComponent(encodeSharePayload(value))}`;
}
