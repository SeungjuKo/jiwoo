/* Supabase 행(snake_case) ↔ 앱 객체(camelCase) 변환 */

export function homeworkFromRow(row) {
  return {
    id: row.id,
    subject: row.subject,
    date: row.date,
    category: row.category || '',
    title: row.title,
    description: row.description || '',
    targetStudentId: row.target_student_id || '',
    createdAt: row.created_at || null,
  };
}

export function homeworkToRow(hw) {
  return {
    id: hw.id,
    subject: hw.subject,
    date: hw.date,
    category: hw.category || '',
    title: hw.title,
    description: hw.description || '',
    target_student_id: hw.targetStudentId || null,
    ...(hw.createdAt ? { created_at: hw.createdAt } : {}),
  };
}

export function homeworkToRowLegacy(hw) {
  return {
    id: hw.id,
    subject: hw.subject,
    date: hw.date,
    category: hw.category || '',
    title: hw.title,
    description: hw.description || '',
    ...(hw.createdAt ? { created_at: hw.createdAt } : {}),
  };
}

export function submissionFromRow(row) {
  return {
    id: row.id,
    submittedAt: row.submitted_at,
    date: row.date,
    studentId: row.student_id || '',
    studentName: row.student_name,
    studentNickname: row.student_nickname,
    subjectId: row.subject_id,
    subjectName: row.subject_name,
    homeworkDoneCount: row.homework_done_count ?? 0,
    homeworkTotalCount: row.homework_total_count ?? 0,
    homeworks: row.homeworks || [],
    checklistSummary: row.checklist_summary || [],
    memo: row.memo || '',
    photos: Array.isArray(row.photos) ? row.photos : [],
    teacherReply: row.teacher_reply || '',
    teacherRepliedAt: row.teacher_replied_at || null,
    readAt: row.read_at || null,
    syncStatus: 'synced',
  };
}

export function submissionToRowLegacy(sub) {
  return {
    id: sub.id,
    submitted_at: sub.submittedAt,
    date: sub.date,
    student_name: sub.studentName,
    student_nickname: sub.studentNickname,
    subject_id: sub.subjectId,
    subject_name: sub.subjectName,
    homework_done_count: sub.homeworkDoneCount,
    homework_total_count: sub.homeworkTotalCount,
    homeworks: sub.homeworks,
    checklist_summary: sub.checklistSummary,
    memo: sub.memo,
  };
}

export function submissionToRow(sub) {
  return {
    ...submissionToRowLegacy(sub),
    student_id: sub.studentId || null,
    photos: Array.isArray(sub.photos) ? sub.photos : [],
    teacher_reply: sub.teacherReply || '',
    teacher_replied_at: sub.teacherRepliedAt || null,
    read_at: sub.readAt || null,
  };
}

export function progressFromRow(row) {
  return {
    id: row.id,
    homeworkId: row.homework_id,
    studentKey: row.student_key,
    studentName: row.student_name,
    studentNickname: row.student_nickname,
    done: !!row.done,
    updatedAt: row.updated_at || null,
  };
}

export function progressToRow(p) {
  return {
    id: p.id,
    homework_id: p.homeworkId,
    student_key: p.studentKey,
    student_name: p.studentName,
    student_nickname: p.studentNickname,
    done: !!p.done,
    updated_at: p.updatedAt || new Date().toISOString(),
  };
}

export function studentStateFromRow(row) {
  return {
    checklists: row.checklists && typeof row.checklists === 'object' ? row.checklists : {},
    memos: row.memos && typeof row.memos === 'object' ? row.memos : {},
    updatedAt: row.updated_at || null,
  };
}

export function studentStateToRow(studentKey, profile, state) {
  return {
    id: studentKey,
    student_name: profile.name,
    student_nickname: profile.nickname,
    checklists: state.checklists,
    memos: state.memos,
    updated_at: new Date().toISOString(),
  };
}

export function problemFromRow(row) {
  return {
    id: row.id,
    studentId: row.student_id,
    studentName: row.student_name,
    studentNickname: row.student_nickname,
    subjectId: row.subject_id,
    book: row.book || '',
    location: row.location,
    mark: row.mark === 'triangle' ? 'triangle' : 'star',
    note: row.note || '',
    resolved: !!row.resolved,
    createdAt: row.created_at || new Date().toISOString(),
    resolvedAt: row.resolved_at || null,
  };
}

export function problemToRow(p) {
  return {
    id: p.id,
    student_id: p.studentId,
    student_name: p.studentName,
    student_nickname: p.studentNickname,
    subject_id: p.subjectId,
    book: p.book || '',
    location: p.location,
    mark: p.mark,
    note: p.note || '',
    resolved: !!p.resolved,
    created_at: p.createdAt,
    resolved_at: p.resolvedAt || null,
  };
}

export function progressId(studentKey, homeworkId) {
  return `${studentKey}__${homeworkId}`;
}
