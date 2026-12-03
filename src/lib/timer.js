function timerKey(studentId, subjectId, today) {
  return `seolwol_timer_${studentId}_${subjectId}_${today}`;
}

export function readTimerSeconds(studentId, subjectId, today) {
  try {
    return Number(localStorage.getItem(timerKey(studentId, subjectId, today))) || 0;
  } catch {
    return 0;
  }
}

export function writeTimerSeconds(studentId, subjectId, today, seconds) {
  try {
    localStorage.setItem(timerKey(studentId, subjectId, today), String(seconds));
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
