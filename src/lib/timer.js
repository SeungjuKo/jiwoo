function timerKey(studentId, subjectId, today) {
  return `seolwol_timer_v2_${studentId}_${subjectId}_${today}`;
}

/**
 * 타임스탬프 기반 타이머 상태({ accumulated: 누적 초, startedAt: 실행 중 시작 ms 또는 null }).
 * 아이폰 화면을 잠그거나 백그라운드로 전환해도 실제 경과 시간 그대로 정확히 계산된다.
 */
export function readTimerState(studentId, subjectId, today) {
  try {
    const raw = localStorage.getItem(timerKey(studentId, subjectId, today));
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        accumulated: Number(parsed.accumulated) || 0,
        startedAt: typeof parsed.startedAt === 'number' ? parsed.startedAt : null,
      };
    }
  } catch {
    // ignore
  }
  return { accumulated: 0, startedAt: null };
}

export function writeTimerState(studentId, subjectId, today, state) {
  try {
    localStorage.setItem(timerKey(studentId, subjectId, today), JSON.stringify(state));
  } catch {
    // ignore
  }
}

export function clearTimerSeconds(studentId, subjectId, today) {
  try {
    localStorage.removeItem(timerKey(studentId, subjectId, today));
  } catch {
    // ignore
  }
}

export function computeElapsedSeconds(state, nowMs = Date.now()) {
  const base = Math.max(0, Number(state?.accumulated) || 0);
  if (typeof state?.startedAt !== 'number') return base;
  return base + Math.max(0, Math.floor((nowMs - state.startedAt) / 1000));
}
