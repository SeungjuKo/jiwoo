export const SCHOOL_NAME = '설월여자고등학교';

export const STORAGE_KEY = 'seolwol_tutoring_react_v2';
export const LEGACY_STORAGE_KEY = 'seolwol_tutoring_react_v1';

export const TEACHER_NAME = '고승주';
export const TEACHER_NICKNAME = '지우지킴이';

/** 체크 시 랜덤으로 표시되는 칭찬 문구 (임의 삭제·축약 금지) */
export const PRAISE_MESSAGES = [
  '볼이 너무 큰데?',
  '볼이 빵빵하네',
  '너무 귀여운 지우!',
  '왕볼따구 한지우 화이팅!',
  '너무 쉽게 먹는 거 아니여?',
  '므가요',
  '므요',
  '지우는 늘 사랑스럽네',
  '따뜻하게 해브렀잖아요.',
];

/** 체크리스트 기록을 보관하는 기간(일). 이보다 오래된 날짜 기록은 정리한다. */
export const CHECKLIST_RETENTION_DAYS = 60;

export function checkIsTeacher(profile) {
  return (
    (profile?.name || '').trim() === TEACHER_NAME &&
    (profile?.nickname || '').trim() === TEACHER_NICKNAME
  );
}

/** 학생 식별 키 (이름 + 별명) */
export function getStudentKey(profile) {
  const name = (profile?.name || '').trim();
  const nickname = (profile?.nickname || '').trim();
  if (!name || !nickname) return '';
  return `${name}::${nickname}`;
}
