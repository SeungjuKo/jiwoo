import { decodeSharePayload, encodeSharePayload } from './share';
import { isSupabaseConfigured, supabase } from './supabase';

/** 공유 리포트 전용 고유 번호 생성 */
export function createSharedReportId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `rep_${crypto.randomUUID()}`;
  }
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const bytes = new Uint8Array(16);
    crypto.getRandomValues(bytes);
    const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
    return `rep_${hex}`;
  }
  throw new Error('안전한 난수 생성기를 사용할 수 없습니다.');
}

/**
 * 학부모 공유용 읽기 전용 주간 리포트 링크 생성.
 * Supabase 연결 시 shared_reports 테이블에 저장하고 공유 링크 반환,
 * 로컬 모드 시 해시 파라미터로 인코딩된 링크 반환.
 */
export async function createSharedReportUrl({ studentId, studentName, studentNickname, payload }) {
  const baseUrl = window.location.href.split(/[?#]/)[0];

  if (isSupabaseConfigured && supabase) {
    const id = createSharedReportId();
    const { error } = await supabase.from('shared_reports').insert({
      id,
      student_id: studentId,
      student_name: studentName,
      student_nickname: studentNickname,
      payload,
    });
    if (!error) {
      return `${baseUrl}#/shared-report/${id}`;
    }
    console.warn('shared_reports 저장 실패(URL 인코딩 폴백):', error.message);
  }

  const encoded = encodeURIComponent(encodeSharePayload({ studentName, studentNickname, payload }));
  return `${baseUrl}#/shared-report/inline?d=${encoded}`;
}

/** 공유 링크에서 리포트 불러오기 (비로그인 접근 가능) */
export async function loadSharedReport(reportId) {
  if (reportId === 'inline') {
    const hashQuery = window.location.hash.split('?')[1] || '';
    const d = new URLSearchParams(hashQuery).get('d');
    if (!d) return null;
    try {
      return decodeSharePayload(decodeURIComponent(d));
    } catch {
      return null;
    }
  }

  if (typeof reportId !== 'string' || !reportId.trim()) return null;
  if (!isSupabaseConfigured || !supabase) return null;

  try {
    const { data, error } = await supabase
      .rpc('get_shared_report', { p_id: reportId })
      .maybeSingle();
    if (error || !data) return null;
    return {
      studentName: data.student_name,
      studentNickname: data.student_nickname,
      payload: data.payload,
      createdAt: data.created_at,
    };
  } catch {
    return null;
  }
}
