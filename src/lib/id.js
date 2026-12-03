/** 충돌 가능성이 낮은 고유 ID 생성 (crypto.randomUUID 미지원 환경 대비 폴백 포함) */
export function createId(prefix) {
  const uuid =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  return prefix ? `${prefix}_${uuid}` : uuid;
}
