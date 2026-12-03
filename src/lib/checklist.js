import { addDays } from './date';

export function checklistItemKey(groupId, index) {
  return `${groupId}_${index}`;
}

/** 특정 날짜의 체크 상태 맵 */
export function getChecklistForDate(checklists, dateIso) {
  return (checklists && checklists[dateIso]) || {};
}

/** 체크리스트 그룹의 체크 개수 */
export function countGroupChecked(group, dayChecklist) {
  return group.items.filter((_, idx) => dayChecklist[checklistItemKey(group.id, idx)])
    .length;
}

/** 보관 기간보다 오래된 날짜 기록 제거 */
export function pruneChecklists(checklists, todayIso, retentionDays) {
  const cutoff = addDays(todayIso, -retentionDays);
  const next = {};
  Object.entries(checklists || {}).forEach(([date, value]) => {
    if (date >= cutoff) next[date] = value;
  });
  return next;
}

/** 제출용 체크리스트 요약 생성 */
export function buildChecklistSummary(groups, dayChecklist) {
  return groups.map((g) => {
    const items = g.items.map((text, idx) => ({
      text,
      checked: !!dayChecklist[checklistItemKey(g.id, idx)],
    }));
    return {
      title: g.title,
      checkedCount: items.filter((i) => i.checked).length,
      totalCount: items.length,
      items,
    };
  });
}
