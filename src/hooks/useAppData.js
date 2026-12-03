import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CHECKLIST_TEMPLATES, createDefaultHomeworks } from '../data/checklists';
import {
  CHECKLIST_RETENTION_DAYS,
  LEGACY_STORAGE_KEYS,
  STORAGE_KEY,
  checkIsTeacher,
  getStudentKey,
} from '../constants';
import { listLocalStudents } from '../lib/auth';
import { deleteQuestionPhotos } from '../lib/image';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { getTodayISO } from '../lib/date';
import { createId } from '../lib/id';
import { readSharedParams } from '../lib/share';
import {
  buildChecklistSummary,
  checklistItemKey,
  getChecklistForDate,
  pruneChecklists,
} from '../lib/checklist';
import {
  examFromRow,
  examToRow,
  homeworkFromRow,
  homeworkToRow,
  homeworkToRowLegacy,
  lessonLogFromRow,
  lessonLogToRow,
  normalizeNextLessons,
  problemFromRow,
  problemToRow,
  problemToRowLegacy,
  progressFromRow,
  progressId,
  progressToRow,
  resolveNextLesson,
  studentStateFromRow,
  studentStateToRow,
  submissionFromRow,
  submissionToRow,
  submissionToRowLegacy,
} from '../lib/mappers';
import { useToday } from './useToday';

const EMPTY_STUDENT_STATE = { checklists: {}, memos: {}, updatedAt: null };
const EMPTY_NEXT_LESSONS = normalizeNextLessons(null);

function isMissingSchemaError(err) {
  if (!err) return false;
  const code = String(err.code || '');
  const msg = String(err.message || '');
  return (
    code === 'PGRST204' ||
    code === 'PGRST205' ||
    code === '42703' ||
    code === '42P01' ||
    msg.includes('schema cache') ||
    msg.includes('does not exist')
  );
}

function sortHomeworks(list) {
  return [...list].sort((a, b) => {
    if (a.date !== b.date) return a.date < b.date ? 1 : -1;
    return (b.createdAt || '').localeCompare(a.createdAt || '');
  });
}

function sortSubmissions(list) {
  return [...list].sort((a, b) => (b.submittedAt || '').localeCompare(a.submittedAt || ''));
}

function sortProblems(list) {
  return [...list].sort((a, b) => {
    if (a.resolved !== b.resolved) return a.resolved ? 1 : -1;
    return (b.createdAt || '').localeCompare(a.createdAt || '');
  });
}

function sortLessonLogs(list) {
  return [...list].sort((a, b) => {
    if (a.date !== b.date) return a.date < b.date ? 1 : -1;
    return (b.createdAt || '').localeCompare(a.createdAt || '');
  });
}

function sortExams(list) {
  return [...list].sort((a, b) => {
    if (a.date !== b.date) return a.date < b.date ? 1 : -1;
    return (b.createdAt || '').localeCompare(a.createdAt || '');
  });
}

function upsertById(list, item) {
  const idx = list.findIndex((x) => x.id === item.id);
  if (idx === -1) return [item, ...list];
  const next = [...list];
  next[idx] = { ...next[idx], ...item };
  return next;
}

function loadInitialData() {
  const base = {
    homeworks: isSupabaseConfigured ? [] : createDefaultHomeworks(getTodayISO()),
    progress: [],
    submissions: [],
    studentStates: {},
    problems: [],
    lessonLogs: [],
    examRecords: [],
    customChecklists: {},
    homeworkTemplates: [],
    nextLessons: EMPTY_NEXT_LESSONS,
    students: [],
  };

  let state = base;
  try {
    const raw =
      localStorage.getItem(STORAGE_KEY) ||
      LEGACY_STORAGE_KEYS.map((k) => localStorage.getItem(k)).find(Boolean);
    if (raw) {
      const parsed = JSON.parse(raw);
      state = {
        ...base,
        homeworks: Array.isArray(parsed.homeworks) ? parsed.homeworks : base.homeworks,
        progress: Array.isArray(parsed.progress) ? parsed.progress : [],
        submissions: Array.isArray(parsed.submissions) ? parsed.submissions : [],
        studentStates:
          parsed.studentStates && typeof parsed.studentStates === 'object'
            ? parsed.studentStates
            : {},
        problems: Array.isArray(parsed.problems) ? parsed.problems : [],
        lessonLogs: Array.isArray(parsed.lessonLogs) ? parsed.lessonLogs : [],
        examRecords: Array.isArray(parsed.examRecords) ? parsed.examRecords : [],
        customChecklists:
          parsed.customChecklists && typeof parsed.customChecklists === 'object'
            ? parsed.customChecklists
            : {},
        homeworkTemplates: Array.isArray(parsed.homeworkTemplates) ? parsed.homeworkTemplates : [],
        nextLessons: normalizeNextLessons(parsed.nextLessons || parsed.nextLesson),
      };
    }
  } catch (e) {
    console.error('로컬 데이터 로드 실패:', e);
  }

  const shared = readSharedParams(window.location.search);
  if (shared.homeworks.length > 0) {
    const existing = new Set(state.homeworks.map((h) => h.id));
    const incoming = shared.homeworks.filter((h) => !existing.has(h.id));
    state = { ...state, homeworks: [...incoming, ...state.homeworks] };
  }
  if (shared.submission && !state.submissions.some((s) => s.id === shared.submission.id)) {
    state = { ...state, submissions: [shared.submission, ...state.submissions] };
  }
  if (shared.hadParams) {
    window.history.replaceState(null, '', window.location.pathname + window.location.hash);
  }

  return {
    ...state,
    homeworks: sortHomeworks(state.homeworks),
    submissions: sortSubmissions(state.submissions),
    problems: sortProblems(state.problems),
    lessonLogs: sortLessonLogs(state.lessonLogs),
    examRecords: sortExams(state.examRecords),
    students: isSupabaseConfigured ? [] : listLocalStudents(),
  };
}

/**
 * 앱 전체 데이터(숙제, 학생별 진행 상태, 체크리스트, 제출, 오답 트래커, 커스텀 체크리스트, 수업 일정)와
 * Supabase 동기화 / localStorage 폴백을 담당하는 훅.
 */
export function useAppData({ profile, notify, onNewHomework } = {}) {
  const [state, setState] = useState(loadInitialData);
  const [syncing, setSyncing] = useState(false);
  const [loadedStateKey, setLoadedStateKey] = useState(null);
  const today = useToday();

  const stateRef = useRef(state);
  stateRef.current = state;
  const profileRef = useRef(profile);
  profileRef.current = profile;
  const notifyRef = useRef(notify);
  const newHwRef = useRef(onNewHomework);
  notifyRef.current = notify;
  newHwRef.current = onNewHomework;
  const say = useCallback((msg) => notifyRef.current?.(msg), []);

  const studentKey = getStudentKey(profile);
  const isTeacher = checkIsTeacher(profile);
  const cloud = isSupabaseConfigured && !!supabase;

  // 로컬 캐시 저장
  useEffect(() => {
    try {
      // eslint-disable-next-line no-unused-vars
      const { students, ...persistable } = state;
      localStorage.setItem(STORAGE_KEY, JSON.stringify(persistable));
    } catch (e) {
      console.error('localStorage 저장 실패:', e);
    }
  }, [state]);

  // 로컬 모드에서 학생 목록 갱신
  useEffect(() => {
    if (!cloud && profile) {
      setState((prev) => ({ ...prev, students: listLocalStudents() }));
    }
  }, [cloud, profile]);

  /** 기본 체크리스트 + 교사 커스텀 체크리스트 병합 */
  const checklistTemplates = useMemo(
    () => ({ ...CHECKLIST_TEMPLATES, ...state.customChecklists }),
    [state.customChecklists]
  );

  /** 학생에게 보이는 숙제(전체 대상 + 본인 배정 숙제) */
  const visibleHomeworks = useMemo(() => {
    if (isTeacher) return state.homeworks;
    return state.homeworks.filter(
      (h) => !h.targetStudentId || h.targetStudentId === studentKey
    );
  }, [state.homeworks, isTeacher, studentKey]);

  const myState = state.studentStates[studentKey] || EMPTY_STUDENT_STATE;
  const todayChecklist = getChecklistForDate(myState.checklists, today);

  const myDoneIds = useMemo(() => {
    const set = new Set();
    state.progress.forEach((p) => {
      if (p.studentKey === studentKey && p.done) set.add(p.homeworkId);
    });
    return set;
  }, [state.progress, studentKey]);

  const mySubmissions = useMemo(
    () =>
      state.submissions.filter(
        (s) =>
          (s.studentId && s.studentId === studentKey) ||
          (!s.studentId &&
            s.studentName === profile?.name &&
            s.studentNickname === profile?.nickname)
      ),
    [state.submissions, studentKey, profile?.name, profile?.nickname]
  );

  const myProblems = useMemo(
    () => state.problems.filter((p) => isTeacher || p.studentId === studentKey),
    [state.problems, isTeacher, studentKey]
  );

  const myLessonLogs = useMemo(
    () =>
      state.lessonLogs.filter(
        (l) => isTeacher || !l.studentId || l.studentId === studentKey
      ),
    [state.lessonLogs, isTeacher, studentKey]
  );

  const myExamRecords = useMemo(
    () => state.examRecords.filter((e) => isTeacher || e.studentId === studentKey),
    [state.examRecords, isTeacher, studentKey]
  );

  const myNextLesson = useMemo(
    () => resolveNextLesson(state.nextLessons, studentKey),
    [state.nextLessons, studentKey]
  );

  /* ------------------------------ 클라우드 동기화 ------------------------------ */

  const lastSyncedStudentStateRef = useRef(null);

  const pushSubmission = useCallback(
    async (submission) => {
      if (!cloud) return true;
      let { error } = await supabase.from('submissions').upsert(submissionToRow(submission));
      if (error && isMissingSchemaError(error)) {
        ({ error } = await supabase.from('submissions').upsert(submissionToRowLegacy(submission)));
      }
      if (error) {
        console.error('제출 저장 오류:', error);
        return false;
      }
      return true;
    },
    [cloud]
  );

  const retryPendingSubmissions = useCallback(async () => {
    if (!cloud) return;
    const pending = stateRef.current.submissions.filter(
      (s) => s.syncStatus === 'pending' || s.syncStatus === 'failed'
    );
    for (const sub of pending) {
      const ok = await pushSubmission(sub);
      setState((prev) => ({
        ...prev,
        submissions: prev.submissions.map((s) =>
          s.id === sub.id ? { ...s, syncStatus: ok ? 'synced' : 'failed' } : s
        ),
      }));
    }
  }, [cloud, pushSubmission]);

  const fetchCloudData = useCallback(async () => {
    const prof = profileRef.current;
    if (!cloud || !prof) return;
    const key = getStudentKey(prof);
    const teacher = checkIsTeacher(prof);
    setSyncing(true);

    try {
      const [
        hwRes,
        subRes,
        progRes,
        stateRes,
        probRes,
        lessonRes,
        examRes,
        clRes,
        setRes,
        studRes,
      ] = await Promise.all([
        supabase.from('homeworks').select('*').order('date', { ascending: false }),
        supabase.from('submissions').select('*').order('submitted_at', { ascending: false }),
        supabase.from('homework_progress').select('*'),
        key
          ? supabase.from('student_states').select('*').eq('id', key).maybeSingle()
          : Promise.resolve({ data: null, error: null }),
        supabase.from('problem_logs').select('*').order('created_at', { ascending: false }),
        supabase.from('lesson_logs').select('*').order('date', { ascending: false }),
        supabase.from('exam_records').select('*').order('date', { ascending: false }),
        supabase.from('custom_checklists').select('*'),
        supabase.from('app_settings').select('*').in('id', ['next_lesson', 'homework_templates']),
        teacher
          ? supabase.from('profiles').select('*').eq('role', 'student').order('name')
          : Promise.resolve({ data: [], error: null }),
      ]);

      if (hwRes.error) throw hwRes.error;
      if (subRes.error) throw subRes.error;

      const optionalErrors = [
        progRes,
        stateRes,
        probRes,
        lessonRes,
        examRes,
        clRes,
        setRes,
        studRes,
      ].filter((r) => r.error && !isMissingSchemaError(r.error));
      if (optionalErrors.length > 0) throw optionalErrors[0].error;

      let homeworks = (hwRes.data || []).map(homeworkFromRow);

      if (homeworks.length === 0 && teacher) {
        const defaults = createDefaultHomeworks(getTodayISO()).map((h) => ({
          ...h,
          createdAt: new Date().toISOString(),
        }));
        let { error } = await supabase.from('homeworks').upsert(defaults.map(homeworkToRow));
        if (error && isMissingSchemaError(error)) {
          ({ error } = await supabase.from('homeworks').upsert(defaults.map(homeworkToRowLegacy)));
        }
        if (!error) homeworks = defaults;
      }

      const serverSubs = (subRes.data || []).map(submissionFromRow);
      const serverSubIds = new Set(serverSubs.map((s) => s.id));

      const customChecklists = {};
      (clRes.data || []).forEach((row) => {
        if (row.subject_id && Array.isArray(row.groups)) {
          customChecklists[row.subject_id] = row.groups;
        }
      });

      const settingsRows = Array.isArray(setRes.data) ? setRes.data : [];
      const nextLessonRow = settingsRows.find((r) => r.id === 'next_lesson');
      const templatesRow = settingsRows.find((r) => r.id === 'homework_templates');
      const nextLessons = normalizeNextLessons(nextLessonRow?.value);
      const homeworkTemplates = Array.isArray(templatesRow?.value) ? templatesRow.value : [];

      setState((prev) => {
        const unsynced = prev.submissions.filter(
          (s) => s.syncStatus !== 'synced' && !serverSubIds.has(s.id)
        );
        let studentStates = prev.studentStates;
        if (key && stateRes.data) {
          const server = studentStateFromRow(stateRes.data);
          const local = prev.studentStates[key];
          lastSyncedStudentStateRef.current = JSON.stringify({
            checklists: server.checklists,
            memos: server.memos,
          });
          const serverIsNewer =
            !local?.updatedAt || (server.updatedAt && server.updatedAt >= local.updatedAt);
          if (serverIsNewer) {
            studentStates = { ...prev.studentStates, [key]: server };
          }
        } else if (key) {
          lastSyncedStudentStateRef.current = null;
        }

        return {
          ...prev,
          homeworks: sortHomeworks(homeworks),
          progress: (progRes.data || []).map(progressFromRow),
          submissions: sortSubmissions([...unsynced, ...serverSubs]),
          studentStates,
          problems: sortProblems((probRes.data || []).map(problemFromRow)),
          lessonLogs: sortLessonLogs((lessonRes.data || []).map(lessonLogFromRow)),
          examRecords: sortExams((examRes.data || []).map(examFromRow)),
          customChecklists,
          homeworkTemplates,
          nextLessons,
          students: (studRes.data || []).map((r) => ({
            id: r.id,
            username: r.username,
            name: r.name,
            nickname: r.nickname,
            role: r.role,
          })),
        };
      });
      if (key) setLoadedStateKey(key);
    } catch (err) {
      console.error('Supabase 동기화 오류:', err);
      say('서버와 동기화하지 못했습니다. 잠시 후 다시 시도해 주세요.');
    } finally {
      setSyncing(false);
    }
    retryPendingSubmissions();
  }, [cloud, say, retryPendingSubmissions]);

  useEffect(() => {
    if (!cloud || !studentKey) return;
    fetchCloudData();
  }, [cloud, studentKey, fetchCloudData]);

  useEffect(() => {
    if (!cloud) return undefined;
    const handler = () => {
      say('인터넷이 다시 연결되어 동기화합니다.');
      fetchCloudData();
    };
    window.addEventListener('online', handler);
    return () => window.removeEventListener('online', handler);
  }, [cloud, fetchCloudData, say]);

  // Realtime 구독
  useEffect(() => {
    if (!cloud || !studentKey) return undefined;

    const channel = supabase
      .channel(`seolwol-rt-${studentKey}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'homeworks' }, (payload) => {
        if (payload.eventType === 'DELETE') {
          const id = payload.old?.id;
          setState((prev) => ({
            ...prev,
            homeworks: prev.homeworks.filter((h) => h.id !== id),
            progress: prev.progress.filter((p) => p.homeworkId !== id),
          }));
          return;
        }
        const hw = homeworkFromRow(payload.new);
        if (!isTeacher && hw.targetStudentId && hw.targetStudentId !== studentKey) return;
        const isNew = !stateRef.current.homeworks.some((h) => h.id === hw.id);
        setState((prev) => ({ ...prev, homeworks: sortHomeworks(upsertById(prev.homeworks, hw)) }));
        if (payload.eventType === 'INSERT' && isNew) newHwRef.current?.(hw);
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'submissions' }, (payload) => {
        if (payload.eventType === 'DELETE') {
          const id = payload.old?.id;
          setState((prev) => ({ ...prev, submissions: prev.submissions.filter((s) => s.id !== id) }));
          return;
        }
        const sub = submissionFromRow(payload.new);
        if (!isTeacher && sub.studentId && sub.studentId !== studentKey) return;
        setState((prev) => ({
          ...prev,
          submissions: sortSubmissions(upsertById(prev.submissions, sub)),
        }));
      })
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'homework_progress' },
        (payload) => {
          if (payload.eventType === 'DELETE') {
            const id = payload.old?.id;
            setState((prev) => ({ ...prev, progress: prev.progress.filter((p) => p.id !== id) }));
            return;
          }
          if (!isTeacher && payload.new.student_key !== studentKey) return;
          const p = progressFromRow(payload.new);
          setState((prev) => ({ ...prev, progress: upsertById(prev.progress, p) }));
        }
      )
      .on('postgres_changes', { event: '*', schema: 'public', table: 'problem_logs' }, (payload) => {
        if (payload.eventType === 'DELETE') {
          const id = payload.old?.id;
          setState((prev) => ({ ...prev, problems: prev.problems.filter((p) => p.id !== id) }));
          return;
        }
        const p = problemFromRow(payload.new);
        if (!isTeacher && p.studentId !== studentKey) return;
        setState((prev) => ({ ...prev, problems: sortProblems(upsertById(prev.problems, p)) }));
      })
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'custom_checklists' },
        (payload) => {
          if (payload.eventType === 'DELETE') {
            const subjId = payload.old?.subject_id;
            setState((prev) => {
              const next = { ...prev.customChecklists };
              delete next[subjId];
              return { ...prev, customChecklists: next };
            });
            return;
          }
          const { subject_id: subjId, groups } = payload.new || {};
          if (subjId && Array.isArray(groups)) {
            setState((prev) => ({
              ...prev,
              customChecklists: { ...prev.customChecklists, [subjId]: groups },
            }));
          }
        }
      )
      .on('postgres_changes', { event: '*', schema: 'public', table: 'lesson_logs' }, (payload) => {
        if (payload.eventType === 'DELETE') {
          const id = payload.old?.id;
          setState((prev) => ({ ...prev, lessonLogs: prev.lessonLogs.filter((l) => l.id !== id) }));
          return;
        }
        const log = lessonLogFromRow(payload.new);
        if (!isTeacher && log.studentId && log.studentId !== studentKey) return;
        setState((prev) => ({
          ...prev,
          lessonLogs: sortLessonLogs(upsertById(prev.lessonLogs, log)),
        }));
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'exam_records' }, (payload) => {
        if (payload.eventType === 'DELETE') {
          const id = payload.old?.id;
          setState((prev) => ({ ...prev, examRecords: prev.examRecords.filter((e) => e.id !== id) }));
          return;
        }
        const ex = examFromRow(payload.new);
        if (!isTeacher && ex.studentId !== studentKey) return;
        setState((prev) => ({
          ...prev,
          examRecords: sortExams(upsertById(prev.examRecords, ex)),
        }));
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'app_settings' }, (payload) => {
        if (payload.new?.id === 'next_lesson' && payload.new.value) {
          setState((prev) => ({
            ...prev,
            nextLessons: normalizeNextLessons(payload.new.value),
          }));
        } else if (payload.new?.id === 'homework_templates' && Array.isArray(payload.new.value)) {
          setState((prev) => ({ ...prev, homeworkTemplates: payload.new.value }));
        }
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [cloud, studentKey, isTeacher]);

  // 체크리스트·메모 자동 동기화 (0.8초 디바운스)
  const myStateJson = JSON.stringify({ checklists: myState.checklists, memos: myState.memos });
  useEffect(() => {
    if (!cloud || !studentKey || loadedStateKey !== studentKey) return undefined;
    if (!myState.updatedAt) return undefined;
    if (myStateJson === lastSyncedStudentStateRef.current) return undefined;

    const timer = setTimeout(async () => {
      const prof = profileRef.current;
      const s = stateRef.current.studentStates[studentKey];
      if (!s || !prof) return;
      const { error } = await supabase
        .from('student_states')
        .upsert(studentStateToRow(studentKey, prof, s));
      if (error) {
        if (!isMissingSchemaError(error)) console.error('체크리스트 저장 오류:', error);
        return;
      }
      lastSyncedStudentStateRef.current = JSON.stringify({
        checklists: s.checklists,
        memos: s.memos,
      });
    }, 800);
    return () => clearTimeout(timer);
  }, [cloud, studentKey, loadedStateKey, myStateJson, myState.updatedAt]);

  /* --------------------------------- 학생 액션 --------------------------------- */

  const updateMyState = useCallback((updater) => {
    setState((prev) => {
      const key = getStudentKey(profileRef.current);
      if (!key) return prev;
      const current = prev.studentStates[key] || EMPTY_STUDENT_STATE;
      const next = updater(current);
      return {
        ...prev,
        studentStates: {
          ...prev.studentStates,
          [key]: {
            ...next,
            checklists: pruneChecklists(next.checklists, getTodayISO(), CHECKLIST_RETENTION_DAYS),
            updatedAt: new Date().toISOString(),
          },
        },
      };
    });
  }, []);

  const toggleHomeworkDone = useCallback(
    async (hwId) => {
      const prof = profileRef.current;
      const key = getStudentKey(prof);
      if (!key) return false;
      const id = progressId(key, hwId);
      const existing = stateRef.current.progress.find((p) => p.id === id);
      const nextDone = !existing?.done;
      const record = {
        id,
        homeworkId: hwId,
        studentKey: key,
        studentName: prof.name,
        studentNickname: prof.nickname,
        done: nextDone,
        updatedAt: new Date().toISOString(),
      };
      setState((prev) => ({ ...prev, progress: upsertById(prev.progress, record) }));

      if (cloud) {
        let { error } = await supabase.from('homework_progress').upsert(progressToRow(record));
        if (error && isMissingSchemaError(error)) {
          ({ error } = await supabase.from('homeworks').update({ done: nextDone }).eq('id', hwId));
        }
        if (error) {
          console.error('숙제 상태 업데이트 오류:', error);
          say('숙제 완료 상태를 서버에 저장하지 못했습니다.');
          setState((prev) => ({
            ...prev,
            progress: existing
              ? upsertById(prev.progress, existing)
              : prev.progress.filter((p) => p.id !== id),
          }));
          return !nextDone;
        }
      }
      return nextDone;
    },
    [cloud, say]
  );

  const toggleChecklistItem = useCallback(
    (itemKey) => {
      const day = getTodayISO();
      const key = getStudentKey(profileRef.current);
      const s = stateRef.current.studentStates[key] || EMPTY_STUDENT_STATE;
      const nextChecked = !getChecklistForDate(s.checklists, day)[itemKey];
      updateMyState((prev) => {
        const dayMap = { ...getChecklistForDate(prev.checklists, day) };
        if (nextChecked) dayMap[itemKey] = true;
        else delete dayMap[itemKey];
        return { ...prev, checklists: { ...prev.checklists, [day]: dayMap } };
      });
      return nextChecked;
    },
    [updateMyState]
  );

  const resetChecklistGroup = useCallback(
    (group) => {
      const day = getTodayISO();
      updateMyState((prev) => {
        const dayMap = { ...getChecklistForDate(prev.checklists, day) };
        group.items.forEach((_, idx) => delete dayMap[checklistItemKey(group.id, idx)]);
        return { ...prev, checklists: { ...prev.checklists, [day]: dayMap } };
      });
    },
    [updateMyState]
  );

  const setMemo = useCallback(
    (subjectId, value) => {
      updateMyState((prev) => ({ ...prev, memos: { ...prev.memos, [subjectId]: value } }));
    },
    [updateMyState]
  );

  const submitChecklist = useCallback(
    async (
      subject,
      subjectHomeworks,
      { photos = [], studyMinutes = 0, clearMemo = true, updateExistingId = '' } = {}
    ) => {
      const prof = profileRef.current;
      const key = getStudentKey(prof);
      const s = stateRef.current.studentStates[key] || EMPTY_STUDENT_STATE;
      const day = getTodayISO();
      const dayChecklist = getChecklistForDate(s.checklists, day);
      const doneIds = new Set(
        stateRef.current.progress
          .filter((p) => p.studentKey === key && p.done)
          .map((p) => p.homeworkId)
      );
      const groups =
        stateRef.current.customChecklists[subject.id] || CHECKLIST_TEMPLATES[subject.id] || [];

      const existing = updateExistingId
        ? stateRef.current.submissions.find((x) => x.id === updateExistingId)
        : null;

      const mergedPhotos = existing ? [...(existing.photos || []), ...photos] : photos;
      const mergedMinutes =
        (existing?.studyMinutes || 0) + Math.max(0, Math.round(Number(studyMinutes) || 0));
      const newMemo = s.memos[subject.id] || '';
      const mergedMemo =
        existing && existing.memo && newMemo && existing.memo !== newMemo
          ? `${existing.memo}\n${newMemo}`
          : newMemo || existing?.memo || '';

      const submission = {
        id: existing ? existing.id : createId('sub'),
        submittedAt: new Date().toISOString(),
        date: day,
        studentId: key,
        studentName: prof.name,
        studentNickname: prof.nickname,
        subjectId: subject.id,
        subjectName: subject.name,
        homeworkDoneCount: subjectHomeworks.filter((h) => doneIds.has(h.id)).length,
        homeworkTotalCount: subjectHomeworks.length,
        homeworks: subjectHomeworks.map((h) => ({ title: h.title, done: doneIds.has(h.id) })),
        checklistSummary: buildChecklistSummary(groups, dayChecklist),
        memo: mergedMemo,
        photos: mergedPhotos,
        teacherPhotos: existing?.teacherPhotos || [],
        studyMinutes: mergedMinutes,
        teacherReply: existing?.teacherReply || '',
        teacherRepliedAt: existing?.teacherRepliedAt || null,
        readAt: null,
        syncStatus: cloud ? 'pending' : 'synced',
      };

      setState((prev) => ({
        ...prev,
        submissions: sortSubmissions(upsertById(prev.submissions, submission)),
      }));

      if (clearMemo && s.memos[subject.id]) {
        updateMyState((prev) => ({ ...prev, memos: { ...prev.memos, [subject.id]: '' } }));
      }

      if (!cloud) return { submission, ok: true };

      const ok = await pushSubmission(submission);
      const finalSub = { ...submission, syncStatus: ok ? 'synced' : 'failed' };
      setState((prev) => ({
        ...prev,
        submissions: prev.submissions.map((x) => (x.id === submission.id ? finalSub : x)),
      }));
      return { submission: finalSub, ok };
    },
    [cloud, pushSubmission, updateMyState]
  );

  const retrySubmission = useCallback(
    async (subId) => {
      const sub = stateRef.current.submissions.find((s) => s.id === subId);
      if (!sub) return false;
      const ok = await pushSubmission(sub);
      setState((prev) => ({
        ...prev,
        submissions: prev.submissions.map((s) =>
          s.id === subId ? { ...s, syncStatus: ok ? 'synced' : 'failed' } : s
        ),
      }));
      return ok;
    },
    [pushSubmission]
  );

  /* -------------------------- 별표·세모 오답 트래커 -------------------------- */

  const addProblem = useCallback(
    async ({ subjectId, book, location, mark, note, photos = [] }) => {
      const prof = profileRef.current;
      const key = getStudentKey(prof);
      if (!key) return false;
      const item = {
        id: createId('prob'),
        studentId: key,
        studentName: prof.name,
        studentNickname: prof.nickname,
        subjectId,
        book: book.trim(),
        location: location.trim(),
        mark: mark === 'triangle' ? 'triangle' : 'star',
        note: note.trim(),
        photos,
        resolved: false,
        createdAt: new Date().toISOString(),
        resolvedAt: null,
      };
      if (cloud) {
        let { error } = await supabase.from('problem_logs').insert(problemToRow(item));
        if (error && isMissingSchemaError(error)) {
          ({ error } = await supabase.from('problem_logs').insert(problemToRowLegacy(item)));
        }
        if (error) {
          console.error('문제 기록 저장 오류:', error);
          say('문제 기록을 저장하지 못했습니다.');
          return false;
        }
      }
      setState((prev) => ({ ...prev, problems: sortProblems([item, ...prev.problems]) }));
      return true;
    },
    [cloud, say]
  );

  const toggleProblemResolved = useCallback(
    async (problemId) => {
      const target = stateRef.current.problems.find((p) => p.id === problemId);
      if (!target) return false;
      const resolved = !target.resolved;
      const resolvedAt = resolved ? new Date().toISOString() : null;
      const updated = { ...target, resolved, resolvedAt };
      setState((prev) => ({ ...prev, problems: sortProblems(upsertById(prev.problems, updated)) }));
      if (cloud) {
        const { error } = await supabase
          .from('problem_logs')
          .update({ resolved, resolved_at: resolvedAt })
          .eq('id', problemId);
        if (error) {
          console.error('문제 상태 변경 오류:', error);
          say('상태를 저장하지 못했습니다.');
          setState((prev) => ({ ...prev, problems: sortProblems(upsertById(prev.problems, target)) }));
          return false;
        }
      }
      return resolved;
    },
    [cloud, say]
  );

  const deleteProblem = useCallback(
    async (problemId) => {
      const target = stateRef.current.problems.find((p) => p.id === problemId);
      if (cloud) {
        const { error } = await supabase.from('problem_logs').delete().eq('id', problemId);
        if (error) {
          console.error('문제 삭제 오류:', error);
          say('문제 기록을 삭제하지 못했습니다.');
          return false;
        }
        if (target?.photos?.length) {
          deleteQuestionPhotos(target.photos);
        }
      }
      setState((prev) => ({ ...prev, problems: prev.problems.filter((p) => p.id !== problemId) }));
      return true;
    },
    [cloud, say]
  );

  /* --------------------------------- 교사 액션 --------------------------------- */

  const sendHomeworks = useCallback(
    async (list) => {
      const withMeta = list.map((h) => ({ ...h, createdAt: h.createdAt || new Date().toISOString() }));
      if (cloud) {
        let { error } = await supabase.from('homeworks').upsert(withMeta.map(homeworkToRow));
        if (error && isMissingSchemaError(error)) {
          ({ error } = await supabase.from('homeworks').upsert(withMeta.map(homeworkToRowLegacy)));
        }
        if (error) {
          console.error('숙제 전송 오류:', error);
          say('숙제 저장 중 오류가 발생했습니다.');
          return false;
        }
      }
      setState((prev) => {
        let homeworks = prev.homeworks;
        withMeta.forEach((h) => {
          homeworks = upsertById(homeworks, h);
        });
        return { ...prev, homeworks: sortHomeworks(homeworks) };
      });
      return true;
    },
    [cloud, say]
  );

  const updateHomework = useCallback(
    async (hw) => {
      if (cloud) {
        let { error } = await supabase
          .from('homeworks')
          .update({
            subject: hw.subject,
            date: hw.date,
            category: hw.category,
            title: hw.title,
            description: hw.description,
            target_student_id: hw.targetStudentId || null,
          })
          .eq('id', hw.id);
        if (error && isMissingSchemaError(error)) {
          ({ error } = await supabase
            .from('homeworks')
            .update({
              subject: hw.subject,
              date: hw.date,
              category: hw.category,
              title: hw.title,
              description: hw.description,
            })
            .eq('id', hw.id));
        }
        if (error) {
          console.error('숙제 수정 오류:', error);
          say('숙제 수정 중 오류가 발생했습니다.');
          return false;
        }
      }
      setState((prev) => ({
        ...prev,
        homeworks: sortHomeworks(upsertById(prev.homeworks, hw)),
      }));
      return true;
    },
    [cloud, say]
  );

  const deleteHomework = useCallback(
    async (hwId) => {
      if (cloud) {
        const { error } = await supabase.from('homeworks').delete().eq('id', hwId);
        if (error) {
          console.error('숙제 삭제 오류:', error);
          say('숙제 삭제 중 오류가 발생했습니다.');
          return false;
        }
      }
      setState((prev) => ({
        ...prev,
        homeworks: prev.homeworks.filter((h) => h.id !== hwId),
        progress: prev.progress.filter((p) => p.homeworkId !== hwId),
      }));
      return true;
    },
    [cloud, say]
  );

  const deleteSubmission = useCallback(
    async (subId) => {
      const sub = stateRef.current.submissions.find((s) => s.id === subId);
      if (cloud && sub?.syncStatus === 'synced') {
        const { error } = await supabase.from('submissions').delete().eq('id', subId);
        if (error) {
          console.error('제출 삭제 오류:', error);
          say('제출 내역 삭제 중 오류가 발생했습니다.');
          return false;
        }
        const allPhotos = [...(sub?.photos || []), ...(sub?.teacherPhotos || [])];
        if (allPhotos.length) {
          deleteQuestionPhotos(allPhotos);
        }
      }
      setState((prev) => ({ ...prev, submissions: prev.submissions.filter((s) => s.id !== subId) }));
      return true;
    },
    [cloud, say]
  );

  const patchSubmission = useCallback(
    async (subId, patch, rowPatch) => {
      const before = stateRef.current.submissions.find((s) => s.id === subId);
      if (!before) return false;
      setState((prev) => ({
        ...prev,
        submissions: prev.submissions.map((s) => (s.id === subId ? { ...s, ...patch } : s)),
      }));
      if (cloud && before.syncStatus === 'synced') {
        const { error } = await supabase.from('submissions').update(rowPatch).eq('id', subId);
        if (error) {
          console.error('제출 내역 업데이트 오류:', error);
          say('서버에 저장하지 못했습니다.');
          setState((prev) => ({
            ...prev,
            submissions: prev.submissions.map((s) => (s.id === subId ? before : s)),
          }));
          return false;
        }
      }
      return true;
    },
    [cloud, say]
  );

  const markSubmissionRead = useCallback(
    (subId) => {
      const sub = stateRef.current.submissions.find((s) => s.id === subId);
      if (!sub || sub.readAt) return Promise.resolve(true);
      const now = new Date().toISOString();
      return patchSubmission(subId, { readAt: now }, { read_at: now });
    },
    [patchSubmission]
  );

  const replyToSubmission = useCallback(
    (subId, reply) => {
      const now = new Date().toISOString();
      const text = reply.trim();
      return patchSubmission(
        subId,
        { teacherReply: text, teacherRepliedAt: text ? now : null, readAt: now },
        { teacher_reply: text, teacher_replied_at: text ? now : null, read_at: now }
      );
    },
    [patchSubmission]
  );

  const addTeacherAnnotatedPhoto = useCallback(
    (subId, photo) => {
      const sub = stateRef.current.submissions.find((s) => s.id === subId);
      if (!sub) return Promise.resolve(false);
      const nextPhotos = [...(sub.teacherPhotos || []), photo];
      const now = new Date().toISOString();
      return patchSubmission(
        subId,
        { teacherPhotos: nextPhotos, teacherRepliedAt: now, readAt: now },
        { teacher_photos: nextPhotos, teacher_replied_at: now, read_at: now }
      );
    },
    [patchSubmission]
  );

  const addExamRecord = useCallback(
    async ({ title, examType, date, subjectId, score, grade, note }) => {
      const prof = profileRef.current;
      const key = getStudentKey(prof);
      if (!key) return false;
      const rec = {
        id: createId('exam'),
        studentId: key,
        studentName: prof.name,
        studentNickname: prof.nickname,
        title: title.trim(),
        examType: examType || '내신',
        date: date || getTodayISO(),
        subjectId: subjectId || '',
        score: score !== '' && score !== null && score !== undefined ? Number(score) : null,
        grade: grade !== '' && grade !== null && grade !== undefined ? Number(grade) : null,
        note: (note || '').trim(),
        createdAt: new Date().toISOString(),
      };
      if (cloud) {
        const { error } = await supabase.from('exam_records').insert(examToRow(rec));
        if (error) {
          console.error('시험 기록 저장 오류:', error);
          say('시험 기록을 저장하지 못했습니다.');
          return false;
        }
      }
      setState((prev) => ({ ...prev, examRecords: sortExams([rec, ...prev.examRecords]) }));
      return true;
    },
    [cloud, say]
  );

  const deleteExamRecord = useCallback(
    async (examId) => {
      if (cloud) {
        const { error } = await supabase.from('exam_records').delete().eq('id', examId);
        if (error) {
          console.error('시험 기록 삭제 오류:', error);
          say('시험 기록을 삭제하지 못했습니다.');
          return false;
        }
      }
      setState((prev) => ({ ...prev, examRecords: prev.examRecords.filter((e) => e.id !== examId) }));
      return true;
    },
    [cloud, say]
  );

  const saveCustomChecklist = useCallback(
    async (subjectId, groups) => {
      if (cloud) {
        const { error } = await supabase.from('custom_checklists').upsert({
          subject_id: subjectId,
          groups,
          updated_at: new Date().toISOString(),
        });
        if (error) {
          console.error('체크리스트 저장 오류:', error);
          say('체크리스트를 서버에 저장하지 못했습니다.');
          return false;
        }
      }
      setState((prev) => ({
        ...prev,
        customChecklists: { ...prev.customChecklists, [subjectId]: groups },
      }));
      return true;
    },
    [cloud, say]
  );

  const resetCustomChecklist = useCallback(
    async (subjectId) => {
      if (cloud) {
        const { error } = await supabase
          .from('custom_checklists')
          .delete()
          .eq('subject_id', subjectId);
        if (error) {
          console.error('체크리스트 복원 오류:', error);
          say('기본 체크리스트로 복원하지 못했습니다.');
          return false;
        }
      }
      setState((prev) => {
        const next = { ...prev.customChecklists };
        delete next[subjectId];
        return { ...prev, customChecklists: next };
      });
      return true;
    },
    [cloud, say]
  );

  const saveNextLesson = useCallback(
    async (lesson, targetStudentId = '') => {
      const slot = {
        date: lesson.date || '',
        time: lesson.time || '',
        note: (lesson.note || '').trim(),
      };
      const prevNorm = normalizeNextLessons(stateRef.current.nextLessons);
      const nextValue = targetStudentId
        ? {
            ...prevNorm,
            byStudent: { ...prevNorm.byStudent, [targetStudentId]: slot },
          }
        : { ...prevNorm, default: slot };

      if (cloud) {
        const { error } = await supabase.from('app_settings').upsert({
          id: 'next_lesson',
          value: nextValue,
          updated_at: new Date().toISOString(),
        });
        if (error) {
          console.error('수업 일정 저장 오류:', error);
          say('수업 일정을 저장하지 못했습니다.');
          return false;
        }
      }
      setState((prev) => ({ ...prev, nextLessons: nextValue }));
      return true;
    },
    [cloud, say]
  );

  const saveHomeworkTemplates = useCallback(
    async (templates) => {
      if (cloud) {
        const { error } = await supabase.from('app_settings').upsert({
          id: 'homework_templates',
          value: templates,
          updated_at: new Date().toISOString(),
        });
        if (error) {
          console.error('숙제 템플릿 저장 오류:', error);
          say('숙제 템플릿을 저장하지 못했습니다.');
          return false;
        }
      }
      setState((prev) => ({ ...prev, homeworkTemplates: templates }));
      return true;
    },
    [cloud, say]
  );

  const addLessonLog = useCallback(
    async ({ date, studentId, studentName, studentNickname, subjectId, progressText, understanding, feedback, nextGoal }) => {
      const log = {
        id: createId('lesson'),
        date: date || getTodayISO(),
        studentId: studentId || '',
        studentName: studentName || '전체 학생',
        studentNickname: studentNickname || '공통',
        subjectId,
        progressText: progressText.trim(),
        understanding: understanding || '중',
        feedback: (feedback || '').trim(),
        nextGoal: (nextGoal || '').trim(),
        createdAt: new Date().toISOString(),
      };
      if (cloud) {
        const { error } = await supabase.from('lesson_logs').insert(lessonLogToRow(log));
        if (error) {
          console.error('수업 일지 저장 오류:', error);
          say('수업 일지를 저장하지 못했습니다.');
          return false;
        }
      }
      setState((prev) => ({ ...prev, lessonLogs: sortLessonLogs([log, ...prev.lessonLogs]) }));
      return true;
    },
    [cloud, say]
  );

  const deleteLessonLog = useCallback(
    async (logId) => {
      if (cloud) {
        const { error } = await supabase.from('lesson_logs').delete().eq('id', logId);
        if (error) {
          console.error('수업 일지 삭제 오류:', error);
          say('수업 일지를 삭제하지 못했습니다.');
          return false;
        }
      }
      setState((prev) => ({ ...prev, lessonLogs: prev.lessonLogs.filter((l) => l.id !== logId) }));
      return true;
    },
    [cloud, say]
  );

  return {
    state,
    cloud,
    syncing,
    today,
    studentKey,
    isTeacher,
    checklistTemplates,
    visibleHomeworks,
    myState,
    todayChecklist,
    myDoneIds,
    mySubmissions,
    myProblems,
    myLessonLogs,
    myExamRecords,
    myNextLesson,
    refresh: fetchCloudData,
    toggleHomeworkDone,
    toggleChecklistItem,
    resetChecklistGroup,
    setMemo,
    submitChecklist,
    retrySubmission,
    addProblem,
    toggleProblemResolved,
    deleteProblem,
    addExamRecord,
    deleteExamRecord,
    sendHomeworks,
    updateHomework,
    deleteHomework,
    deleteSubmission,
    markSubmissionRead,
    replyToSubmission,
    addTeacherAnnotatedPhoto,
    saveCustomChecklist,
    resetCustomChecklist,
    saveNextLesson,
    saveHomeworkTemplates,
    addLessonLog,
    deleteLessonLog,
  };
}
