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
    teacherPhotos: Array.isArray(row.teacher_photos) ? row.teacher_photos : [],
    studyMinutes: Number(row.study_minutes) || 0,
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
    teacher_photos: Array.isArray(sub.teacherPhotos) ? sub.teacherPhotos : [],
    study_minutes: Number(sub.studyMinutes) || 0,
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
    photos: Array.isArray(row.photos) ? row.photos : [],
    resolved: !!row.resolved,
    createdAt: row.created_at || new Date().toISOString(),
    resolvedAt: row.resolved_at || null,
  };
}

export function problemToRowLegacy(p) {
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

export function problemToRow(p) {
  return {
    ...problemToRowLegacy(p),
    photos: Array.isArray(p.photos) ? p.photos : [],
  };
}

export function lessonLogFromRow(row) {
  return {
    id: row.id,
    date: row.date,
    studentId: row.student_id || '',
    studentName: row.student_name,
    studentNickname: row.student_nickname,
    subjectId: row.subject_id,
    progressText: row.progress_text,
    understanding: row.understanding || '중',
    feedback: row.feedback || '',
    nextGoal: row.next_goal || '',
    createdAt: row.created_at || new Date().toISOString(),
  };
}

export function lessonLogToRow(log) {
  return {
    id: log.id,
    date: log.date,
    student_id: log.studentId || null,
    student_name: log.studentName,
    student_nickname: log.studentNickname,
    subject_id: log.subjectId,
    progress_text: log.progressText,
    understanding: log.understanding || '중',
    feedback: log.feedback || '',
    next_goal: log.nextGoal || '',
    created_at: log.createdAt,
  };
}

export const EMPTY_LESSON_SLOT = { date: '', time: '', note: '' };

/** 구 형식({date,time,note})과 신 형식({default,byStudent}) 모두 안전하게 정규화 */
export function normalizeNextLessons(raw) {
  if (!raw || typeof raw !== 'object') {
    return { default: { ...EMPTY_LESSON_SLOT }, byStudent: {} };
  }
  if ('default' in raw || 'byStudent' in raw) {
    return {
      default: { ...EMPTY_LESSON_SLOT, ...(raw.default || {}) },
      byStudent: raw.byStudent && typeof raw.byStudent === 'object' ? raw.byStudent : {},
    };
  }
  return {
    default: { ...EMPTY_LESSON_SLOT, date: raw.date || '', time: raw.time || '', note: raw.note || '' },
    byStudent: {},
  };
}

export function resolveNextLesson(nextLessons, studentKey) {
  const norm = normalizeNextLessons(nextLessons);
  const specific = studentKey && norm.byStudent[studentKey];
  if (specific?.date) return { ...EMPTY_LESSON_SLOT, ...specific };
  return norm.default;
}

export function progressId(studentKey, homeworkId) {
  return `${studentKey}__${homeworkId}`;
}

export function examFromRow(row) {
  return {
    id: row.id,
    studentId: row.student_id,
    studentName: row.student_name,
    studentNickname: row.student_nickname,
    title: row.title,
    examType: row.exam_type || '내신',
    date: row.date,
    subjectId: row.subject_id || '',
    score: row.score !== null && row.score !== undefined ? Number(row.score) : null,
    grade: row.grade !== null && row.grade !== undefined ? Number(row.grade) : null,
    note: row.note || '',
    createdAt: row.created_at || new Date().toISOString(),
  };
}

export function examToRow(e) {
  return {
    id: e.id,
    student_id: e.studentId,
    student_name: e.studentName,
    student_nickname: e.studentNickname,
    title: e.title,
    exam_type: e.examType || '내신',
    date: e.date,
    subject_id: e.subjectId || '',
    score: e.score !== null && e.score !== '' ? Number(e.score) : null,
    grade: e.grade !== null && e.grade !== '' ? Number(e.grade) : null,
    note: e.note || '',
    created_at: e.createdAt,
  };
}
