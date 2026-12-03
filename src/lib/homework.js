/**
 * 숙제를 날짜/완료 여부 기준으로 분류한다.
 * - today: 오늘 날짜 숙제
 * - overdue: 지난 날짜인데 아직 완료하지 않은 숙제 (밀린 숙제)
 * - upcoming: 미래 날짜 숙제
 * - pastDone: 지난 날짜이면서 완료한 숙제
 */
export function classifyHomeworks(homeworks, todayIso, doneIds) {
  const result = { today: [], overdue: [], upcoming: [], pastDone: [] };
  homeworks.forEach((hw) => {
    if (hw.date === todayIso) result.today.push(hw);
    else if (hw.date > todayIso) result.upcoming.push(hw);
    else if (doneIds.has(hw.id)) result.pastDone.push(hw);
    else result.overdue.push(hw);
  });
  result.upcoming.sort((a, b) => (a.date < b.date ? -1 : 1));
  return result;
}

/** 해당 학생이 지금 신경 써야 하는 숙제(오늘 + 밀린 숙제) */
export function getActiveHomeworks(homeworks, todayIso, doneIds) {
  const { today, overdue } = classifyHomeworks(homeworks, todayIso, doneIds);
  return [...today, ...overdue];
}
