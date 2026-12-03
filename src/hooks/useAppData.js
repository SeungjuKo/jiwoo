import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CHECKLIST_TEMPLATES, createDefaultHomeworks } from '../data/checklists';
import {
  CHECKLIST_RETENTION_DAYS,
  LEGACY_STORAGE_KEY,
  SCHOOL_NAME,
  STORAGE_KEY,
  checkIsTeacher,
  getStudentKey,
} from '../constants';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { getTodayISO } from '../lib/date';
import { useToday } from './useToday';
import { createId } from '../lib/id';
import { readSharedParams } from '../lib/share';
import {
  buildChecklistSummary,
  checklistItemKey,
  getChecklistForDate,
  pruneChecklists,
} from '../lib/checklist';
import {
  homeworkFromRow,
  homeworkToRow,
  progressFromRow,
  progressId,
  progressToRow,
  studentStateFromRow,
  studentStateToRow,
  submissionFromRow,
  submissionToRow,
  submissionToRowLegacy,
} from '../lib/mappers';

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

const EMPTY_STUDENT_STATE = { checklists: {}, memos: {}, updatedAt: null };

function sortHomeworks(list) {
  return [...list].sort((a, b) => {
    if (a.date !== b.date) return a.date < b.date ? 1 : -1;
    return (b.createdAt || '').localeCompare(a.createdAt || '');
  });
}

function sortSubmissions(list) {
  return [...list].sort((a, b) => (b.submittedAt || '').localeCompare(a.submittedAt || ''));
}

function upsertById(list, item) {
  const idx = list.findIndex((x) => x.id === item.id);
  if (idx === -1) return [item, ...list];
  const next = [...list];
  next[idx] = { ...next[idx], ...item };
  return next;
}

/** 이전 버전(v1) localStorage 데이터를 v2 구조로 변환 */
function migrateLegacyState(legacy, base) {
  const today = getTodayISO();
  const profile = { ...base.profile, ...(legacy.profile || {}), school: SCHOOL_NAME };
  const studentKey = getStudentKey(profile);
  const legacyHomeworks = Array.isArray(legacy.homeworks) ? legacy.homeworks : [];

  const progress = studentKey
    ? legacyHomeworks
        .filter((h) => h && h.done)
        .map((h) => ({
          id: progressId(studentKey, h.id),
          homeworkId: h.id,
          studentKey,
          studentName: profile.name,
          studentNickname: profile.nickname,
          done: true,
          updatedAt: new Date().toISOString(),
        }))
    : [];

  const studentStates = studentKey
    ? {
        [studentKey]: {
          checklists:
            legacy.checklist && Object.keys(legacy.checklist).length > 0
              ? { [today]: legacy.checklist }
              : {},
          memos: legacy.memos || {},
          updatedAt: new Date().toISOString(),
        },
      }
    : {};

  return {
    ...base,
    profile,
    // eslint-disable-next-line no-unused-vars
    homeworks: legacyHomeworks.map(({ done, ...rest }) => rest),
    progress,
    submissions: (Array.isArray(legacy.submissions) ? legacy.submissions : []).map((s) => ({
      teacherReply: '',
      teacherRepliedAt: null,
      readAt: null,
      ...s,
      syncStatus: 'synced',
    })),
    studentStates,
  };
}

function loadInitialState() {
  const base = {
    profile: { school: SCHOOL_NAME, name: '', nickname: '' },
    homeworks: isSupabaseConfigured ? [] : createDefaultHomeworks(getTodayISO()),
    progress: [],
    submissions: [],
    studentStates: {},
  };

  let state = base;
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      state = {
        ...base,
        ...parsed,
        profile: { ...base.profile, ...(parsed.profile || {}), school: SCHOOL_NAME },
        homeworks: Array.isArray(parsed.homeworks) ? parsed.homeworks : base.homeworks,
        progress: Array.isArray(parsed.progress) ? parsed.progress : [],
        submissions: Array.isArray(parsed.submissions) ? parsed.submissions : [],
        studentStates:
          parsed.studentStates && typeof parsed.studentStates === 'object'
            ? parsed.studentStates
            : {},
      };
    } else {
      const legacy = localStorage.getItem(LEGACY_STORAGE_KEY);
      if (legacy) state = migrateLegacyState(JSON.parse(legacy), base);
    }
  } catch (e) {
    console.error('저장된 데이터를 불러오지 못했습니다:', e);
  }

  // 공유 링크(?hw=, ?sub=)로 전달된 데이터 반영 후 URL 정리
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
  };
}

/**
 * 앱 전체 데이터(숙제, 학생별 진행 상태, 체크리스트, 제출 내역)와
 * Supabase 동기화 / localStorage 폴백을 담당하는 훅.
 */
export function useAppData({ notify, onNewHomework } = {}) {
  const [state, setState] = useState(loadInitialState);
  const [syncing, setSyncing] = useState(false);
  // 서버의 학생 상태를 한 번 이상 불러온 학생 키 (불러오기 전에는 서버로 덮어쓰지 않음)
  const [loadedStateKey, setLoadedStateKey] = useState(null);
  const today = useToday();
  const stateRef = useRef(state);
  stateRef.current = state;

  const notifyRef = useRef(notify);
  const newHwRef = useRef(onNewHomework);
  notifyRef.current = notify;
  newHwRef.current = onNewHomework;
  const say = useCallback((msg) => notifyRef.current?.(msg), []);

  const { profile } = state;
  const studentKey = getStudentKey(profile);
  const isTeacher = checkIsTeacher(profile);
  const cloud = isSupabaseConfigured && !!supabase;

  // 로컬 저장 (Supabase 사용 시에도 오프라인 캐시로 활용)
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {
      console.error('localStorage 저장 실패:', e);
    }
  }, [state]);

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
        (s) => s.studentName === profile.name && s.studentNickname === profile.nickname
      ),
    [state.submissions, profile.name, profile.nickname]
  );

  /* ------------------------------ 클라우드 동기화 ------------------------------ */

  const lastSyncedStudentStateRef = useRef(null);

  const pushSubmission = useCallback(
    async (submission) => {
      if (!cloud) return true;
      let { error } = await supabase
        .from('submissions')
        .upsert(submissionToRow(submission));
      if (error && isMissingSchemaError(error)) {
        // 아직 새 스키마(teacher_reply, read_at 등)가 반영되지 않은 경우 구 스키마로 재시도
        console.warn('새 제출 컬럼이 없어 구 스키마로 전송합니다. schema.sql을 실행해 주세요.');
        ({ error } = await supabase
          .from('submissions')
          .upsert(submissionToRowLegacy(submission)));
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
    if (!cloud) return;
    const current = stateRef.current;
    const key = getStudentKey(current.profile);
    const teacher = checkIsTeacher(current.profile);
    setSyncing(true);
    try {
      let subQuery = supabase
        .from('submissions')
        .select('*')
        .order('submitted_at', { ascending: false });
      let progQuery = supabase.from('homework_progress').select('*');
      if (!teacher) {
        subQuery = subQuery
          .eq('student_name', current.profile.name)
          .eq('student_nickname', current.profile.nickname);
        progQuery = progQuery.eq('student_key', key || '__none__');
      }

      const [hwRes, subRes, progRes, stateRes] = await Promise.all([
        supabase.from('homeworks').select('*').order('date', { ascending: false }),
        subQuery,
        progQuery,
        key
          ? supabase.from('student_states').select('*').eq('id', key).maybeSingle()
          : Promise.resolve({ data: null, error: null }),
      ]);
      if (hwRes.error) throw hwRes.error;
      if (subRes.error) throw subRes.error;
      if (progRes.error && !isMissingSchemaError(progRes.error)) throw progRes.error;
      if (stateRes.error && !isMissingSchemaError(stateRes.error)) throw stateRes.error;
      if (progRes.error || stateRes.error) {
        console.warn('새 Supabase 테이블이 아직 없습니다. supabase/schema.sql을 실행해 주세요.');
      }

      let homeworks = (hwRes.data || []).map(homeworkFromRow);

      // 테이블이 비어 있으면 교사 접속 시에만 기본 수학 3단계 숙제를 시드
      if (homeworks.length === 0 && teacher) {
        const defaults = createDefaultHomeworks(getTodayISO()).map((h) => ({
          ...h,
          createdAt: new Date().toISOString(),
        }));
        const { error } = await supabase.from('homeworks').upsert(defaults.map(homeworkToRow));
        if (!error) homeworks = defaults;
      }

      const serverSubs = (subRes.data || []).map(submissionFromRow);
      const serverSubIds = new Set(serverSubs.map((s) => s.id));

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

  // 최초 로드 + 프로필 변경 시 재로딩
  useEffect(() => {
    if (!cloud || !studentKey) return;
    fetchCloudData();
  }, [cloud, studentKey, fetchCloudData]);

  // 온라인 복귀 시 실패한 제출 재전송
  useEffect(() => {
    if (!cloud) return undefined;
    const handler = () => {
      say('인터넷이 다시 연결되어 동기화합니다.');
      fetchCloudData();
    };
    window.addEventListener('online', handler);
    return () => window.removeEventListener('online', handler);
  }, [cloud, fetchCloudData, say]);

  // Realtime: 변경된 행만 상태에 반영 (전체 재조회 없음)
  useEffect(() => {
    if (!cloud || !studentKey) return undefined;

    const isMine = (row) =>
      isTeacher ||
      (row.student_name === profile.name && row.student_nickname === profile.nickname);

    const channel = supabase
      .channel(`seolwol-realtime-${studentKey}`)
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
        const isNew = !stateRef.current.homeworks.some((h) => h.id === hw.id);
        setState((prev) => ({ ...prev, homeworks: sortHomeworks(upsertById(prev.homeworks, hw)) }));
        if (payload.eventType === 'INSERT' && isNew) newHwRef.current?.(hw);
      })
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'submissions' },
        (payload) => {
          if (payload.eventType === 'DELETE') {
            const id = payload.old?.id;
            setState((prev) => ({
              ...prev,
              submissions: prev.submissions.filter((s) => s.id !== id),
            }));
            return;
          }
          if (!isMine(payload.new)) return;
          const sub = submissionFromRow(payload.new);
          setState((prev) => ({
            ...prev,
            submissions: sortSubmissions(upsertById(prev.submissions, sub)),
          }));
        }
      )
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
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [cloud, studentKey, isTeacher, profile.name, profile.nickname]);

  // 체크리스트·메모를 서버에 저장 (입력이 멈춘 뒤 0.8초 후)
  const myStateJson = JSON.stringify({ checklists: myState.checklists, memos: myState.memos });
  useEffect(() => {
    if (!cloud || !studentKey || loadedStateKey !== studentKey) return undefined;
    if (!myState.updatedAt) return undefined;
    if (myStateJson === lastSyncedStudentStateRef.current) return undefined;

    const timer = setTimeout(async () => {
      const current = stateRef.current;
      const s = current.studentStates[studentKey];
      if (!s) return;
      const { error } = await supabase
        .from('student_states')
        .upsert(studentStateToRow(studentKey, current.profile, s));
      if (error) {
        console.error('체크리스트 저장 오류:', error);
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

  const updateMyState = useCallback(
    (updater) => {
      setState((prev) => {
        const key = getStudentKey(prev.profile);
        if (!key) return prev;
        const current = prev.studentStates[key] || EMPTY_STUDENT_STATE;
        const next = updater(current);
        return {
          ...prev,
          studentStates: {
            ...prev.studentStates,
            [key]: {
              ...next,
              checklists: pruneChecklists(
                next.checklists,
                getTodayISO(),
                CHECKLIST_RETENTION_DAYS
              ),
              updatedAt: new Date().toISOString(),
            },
          },
        };
      });
    },
    []
  );

  const saveProfile = useCallback((name, nickname) => {
    setState((prev) => ({ ...prev, profile: { school: SCHOOL_NAME, name, nickname } }));
  }, []);

  /** 숙제 완료 토글. 변경 후 완료 여부를 반환 */
  const toggleHomeworkDone = useCallback(
    async (hwId) => {
      const current = stateRef.current;
      const key = getStudentKey(current.profile);
      if (!key) return false;
      const id = progressId(key, hwId);
      const existing = current.progress.find((p) => p.id === id);
      const nextDone = !existing?.done;
      const record = {
        id,
        homeworkId: hwId,
        studentKey: key,
        studentName: current.profile.name,
        studentNickname: current.profile.nickname,
        done: nextDone,
        updatedAt: new Date().toISOString(),
      };
      setState((prev) => ({ ...prev, progress: upsertById(prev.progress, record) }));

      if (cloud) {
        let { error } = await supabase.from('homework_progress').upsert(progressToRow(record));
        if (error && isMissingSchemaError(error)) {
          ({ error } = await supabase
            .from('homeworks')
            .update({ done: nextDone })
            .eq('id', hwId));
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

  /** 오늘 체크리스트 항목 토글. 변경 후 체크 여부를 반환 */
  const toggleChecklistItem = useCallback(
    (itemKey) => {
      const day = getTodayISO();
      const current = stateRef.current;
      const s = current.studentStates[getStudentKey(current.profile)] || EMPTY_STUDENT_STATE;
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

  /**
   * 체크리스트 제출. 서버 전송에 실패해도 로컬에 '전송 실패'로 남겨 재전송할 수 있게 한다.
   * @returns {{submission: object, ok: boolean}}
   */
  const submitChecklist = useCallback(
    async (subject, subjectHomeworks) => {
      const current = stateRef.current;
      const key = getStudentKey(current.profile);
      const s = current.studentStates[key] || EMPTY_STUDENT_STATE;
      const day = getTodayISO();
      const dayChecklist = getChecklistForDate(s.checklists, day);
      const doneIds = new Set(
        current.progress.filter((p) => p.studentKey === key && p.done).map((p) => p.homeworkId)
      );

      const submission = {
        id: createId('sub'),
        submittedAt: new Date().toISOString(),
        date: day,
        studentName: current.profile.name,
        studentNickname: current.profile.nickname,
        subjectId: subject.id,
        subjectName: subject.name,
        homeworkDoneCount: subjectHomeworks.filter((h) => doneIds.has(h.id)).length,
        homeworkTotalCount: subjectHomeworks.length,
        homeworks: subjectHomeworks.map((h) => ({ title: h.title, done: doneIds.has(h.id) })),
        checklistSummary: buildChecklistSummary(CHECKLIST_TEMPLATES[subject.id] || [], dayChecklist),
        memo: s.memos[subject.id] || '',
        teacherReply: '',
        teacherRepliedAt: null,
        readAt: null,
        syncStatus: cloud ? 'pending' : 'synced',
      };

      setState((prev) => ({ ...prev, submissions: [submission, ...prev.submissions] }));

      if (!cloud) return { submission, ok: true };

      const ok = await pushSubmission(submission);
      const finalSub = { ...submission, syncStatus: ok ? 'synced' : 'failed' };
      setState((prev) => ({
        ...prev,
        submissions: prev.submissions.map((x) => (x.id === submission.id ? finalSub : x)),
      }));
      return { submission: finalSub, ok };
    },
    [cloud, pushSubmission]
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

  /* --------------------------------- 교사 액션 --------------------------------- */

  /** 숙제 여러 건 전송(같은 ID면 덮어쓰기) */
  const sendHomeworks = useCallback(
    async (list) => {
      const withMeta = list.map((h) => ({ ...h, createdAt: h.createdAt || new Date().toISOString() }));
      if (cloud) {
        const { error } = await supabase.from('homeworks').upsert(withMeta.map(homeworkToRow));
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
        const { error } = await supabase
          .from('homeworks')
          .update({
            subject: hw.subject,
            date: hw.date,
            category: hw.category,
            title: hw.title,
            description: hw.description,
          })
          .eq('id', hw.id);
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
      }
      setState((prev) => ({
        ...prev,
        submissions: prev.submissions.filter((s) => s.id !== subId),
      }));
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

  return {
    state,
    cloud,
    syncing,
    today,
    studentKey,
    isTeacher,
    myState,
    todayChecklist,
    myDoneIds,
    mySubmissions,
    refresh: fetchCloudData,
    saveProfile,
    toggleHomeworkDone,
    toggleChecklistItem,
    resetChecklistGroup,
    setMemo,
    submitChecklist,
    retrySubmission,
    sendHomeworks,
    updateHomework,
    deleteHomework,
    deleteSubmission,
    markSubmissionRead,
    replyToSubmission,
  };
}
