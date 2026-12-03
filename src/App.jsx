import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CHECKLIST_TEMPLATES,
  SUBJECTS,
  createDefaultHomeworks,
} from './data/checklists';
import { isSupabaseConfigured, supabase } from './lib/supabase';

const STORAGE_KEY = 'seolwol_tutoring_react_v1';
const TEACHER_NAME = '고승주';
const TEACHER_NICKNAME = '지우지킴이';

function checkIsTeacher(profile) {
  return (
    (profile?.name || '').trim() === TEACHER_NAME &&
    (profile?.nickname || '').trim() === TEACHER_NICKNAME
  );
}

function getTodayISO() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function formatKoreanDate(isoStr) {
  if (!isoStr) return '';
  const [y, m, d] = isoStr.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  const days = ['일', '월', '화', '수', '목', '금', '토'];
  return `${y}년 ${m}월 ${d}일 (${days[date.getDay()]})`;
}

function formatDateTime(isoDateTime) {
  if (!isoDateTime) return '';
  const dt = new Date(isoDateTime);
  const m = dt.getMonth() + 1;
  const d = dt.getDate();
  const hh = String(dt.getHours()).padStart(2, '0');
  const mm = String(dt.getMinutes()).padStart(2, '0');
  return `${m}월 ${d}일 ${hh}:${mm}`;
}

const PRAISE_MESSAGES = [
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

function renderHighlightedText(text) {
  const parts = text.split(/(‘왜’|’왜‘|별표|세모|동그라미)/g);
  return parts.map((part, i) =>
    ['‘왜’', '’왜‘', '별표', '세모', '동그라미'].includes(part) ? (
      <span key={i} className="kw">
        {part}
      </span>
    ) : (
      part
    )
  );
}

function mapSubmissionFromRow(row) {
  return {
    id: row.id,
    submittedAt: row.submitted_at,
    date: row.date,
    studentName: row.student_name,
    studentNickname: row.student_nickname,
    subjectId: row.subject_id,
    subjectName: row.subject_name,
    homeworkDoneCount: row.homework_done_count,
    homeworkTotalCount: row.homework_total_count,
    homeworks: row.homeworks || [],
    checklistSummary: row.checklist_summary || [],
    memo: row.memo || '',
  };
}

function mapSubmissionToRow(sub) {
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

function loadInitialState() {
  const today = getTodayISO();
  let state = {
    profile: { school: '설월여자고등학교', name: '', nickname: '' },
    homeworks: createDefaultHomeworks(today),
    checklist: {},
    memos: {},
    submissions: [],
  };

  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      state = {
        ...state,
        ...parsed,
        profile: {
          ...state.profile,
          ...(parsed.profile || {}),
          school: '설월여자고등학교',
        },
        submissions: Array.isArray(parsed.submissions) ? parsed.submissions : [],
      };
    }
  } catch (e) {
    console.error(e);
  }

  const params = new URLSearchParams(window.location.search);

  try {
    const hwParam = params.get('hw');
    if (hwParam) {
      const decoded = JSON.parse(decodeURIComponent(escape(atob(hwParam))));
      if (Array.isArray(decoded)) {
        const existingIds = new Set(state.homeworks.map((h) => h.id));
        decoded.forEach((item) => {
          if (!existingIds.has(item.id)) state.homeworks.unshift(item);
        });
      }
    }
  } catch (e) {
    console.warn('공유 숙제 파싱 실패:', e);
  }

  try {
    const subParam = params.get('sub');
    if (subParam) {
      const decodedSub = JSON.parse(decodeURIComponent(escape(atob(subParam))));
      if (decodedSub && decodedSub.id) {
        const exists = state.submissions.some((s) => s.id === decodedSub.id);
        if (!exists) state.submissions.unshift(decodedSub);
      }
    }
  } catch (e) {
    console.warn('공유 제출 내역 파싱 실패:', e);
  }

  return state;
}

export default function App() {
  const [appState, setAppState] = useState(loadInitialState);
  const [editingProfile, setEditingProfile] = useState(
    () => !(appState.profile.name && appState.profile.nickname)
  );
  const [nameInput, setNameInput] = useState(appState.profile.name || '');
  const [nicknameInput, setNicknameInput] = useState(
    appState.profile.nickname || ''
  );

  const isTeacher = checkIsTeacher(appState.profile);
  const [mode, setMode] = useState(() =>
    checkIsTeacher(appState.profile) ? 'teacher' : 'student'
  );
  const [selectedSubjectId, setSelectedSubjectId] = useState(null);

  // Teacher states
  const [teacherTab, setTeacherTab] = useState('submissions');
  const [teacherSubject, setTeacherSubject] = useState('math');
  const [hwDate, setHwDate] = useState(getTodayISO);
  const [hwCategory, setHwCategory] = useState(
    CHECKLIST_TEMPLATES.math[0].title
  );
  const [hwTitle, setHwTitle] = useState('');
  const [hwDesc, setHwDesc] = useState('');
  const [expandedSubId, setExpandedSubId] = useState(null);

  // Praise, toast, sync states
  const [praiseBanner, setPraiseBanner] = useState(null);
  const [toastMsg, setToastMsg] = useState('');
  const [syncing, setSyncing] = useState(false);
  const praiseTimerRef = useRef(null);
  const toastTimerRef = useRef(null);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(appState));
  }, [appState]);

  useEffect(() => {
    if (!isTeacher && mode === 'teacher') {
      setMode('student');
    }
  }, [isTeacher, mode]);

  useEffect(() => {
    const groups = CHECKLIST_TEMPLATES[teacherSubject] || [];
    if (groups.length > 0) {
      setHwCategory(groups[0].title);
    }
  }, [teacherSubject]);

  const showToast = (msg) => {
    setToastMsg(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToastMsg(''), 2600);
  };

  const fetchCloudData = useCallback(async () => {
    if (!isSupabaseConfigured || !supabase) return;
    setSyncing(true);
    try {
      const [{ data: hwRows, error: hwErr }, { data: subRows, error: subErr }] =
        await Promise.all([
          supabase
            .from('homeworks')
            .select('*')
            .order('created_at', { ascending: false }),
          supabase
            .from('submissions')
            .select('*')
            .order('submitted_at', { ascending: false }),
        ]);

      if (hwErr) throw hwErr;
      if (subErr) throw subErr;

      let finalHomeworks = hwRows || [];
      // 최초 Supabase 테이블이 비어 있을 경우 기본 수학 3단계 숙제 자동 시드
      if (finalHomeworks.length === 0) {
        const defaults = createDefaultHomeworks(getTodayISO());
        const { error: seedErr } = await supabase
          .from('homeworks')
          .upsert(defaults);
        if (!seedErr) {
          finalHomeworks = defaults;
        }
      }

      setAppState((prev) => ({
        ...prev,
        homeworks: finalHomeworks,
        submissions: (subRows || []).map(mapSubmissionFromRow),
      }));
    } catch (err) {
      console.error('Supabase 동기화 오류:', err);
    } finally {
      setSyncing(false);
    }
  }, []);

  // Supabase 초기 로드 및 Realtime 구독
  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) return;

    fetchCloudData();

    const channel = supabase
      .channel('seolwol-realtime')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'homeworks' },
        () => {
          fetchCloudData();
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'submissions' },
        () => {
          fetchCloudData();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [fetchCloudData]);

  const triggerPraise = () => {
    const text =
      PRAISE_MESSAGES[Math.floor(Math.random() * PRAISE_MESSAGES.length)];
    setPraiseBanner({ id: Date.now(), text });
    if (praiseTimerRef.current) clearTimeout(praiseTimerRef.current);
    praiseTimerRef.current = setTimeout(() => setPraiseBanner(null), 2600);
  };

  const handleProfileSubmit = (e) => {
    e.preventDefault();
    const name = nameInput.trim();
    const nickname = nicknameInput.trim();
    if (!name || !nickname) return;
    const nextProfile = { school: '설월여자고등학교', name, nickname };
    setAppState((prev) => ({
      ...prev,
      profile: nextProfile,
    }));
    setEditingProfile(false);
    setSelectedSubjectId(null);
    setMode(checkIsTeacher(nextProfile) ? 'teacher' : 'student');
  };

  const toggleHomeworkDone = async (hwId) => {
    const target = appState.homeworks.find((h) => h.id === hwId);
    if (!target) return;
    const nextDoneValue = !target.done;

    setAppState((prev) => ({
      ...prev,
      homeworks: prev.homeworks.map((h) =>
        h.id === hwId ? { ...h, done: nextDoneValue } : h
      ),
    }));

    if (nextDoneValue) triggerPraise();

    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase
        .from('homeworks')
        .update({ done: nextDoneValue })
        .eq('id', hwId);
      if (error) console.error('숙제 상태 업데이트 오류:', error);
    }
  };

  const toggleChecklistItem = (key) => {
    const nextChecked = !appState.checklist[key];
    setAppState((prev) => ({
      ...prev,
      checklist: { ...prev.checklist, [key]: nextChecked },
    }));
    if (nextChecked) triggerPraise();
  };

  const resetChecklistGroup = (group) => {
    setAppState((prev) => {
      const nextCl = { ...prev.checklist };
      group.items.forEach((_, idx) => {
        delete nextCl[`${group.id}_${idx}`];
      });
      return { ...prev, checklist: nextCl };
    });
    showToast(`'${group.title}' 체크리스트가 초기화되었습니다.`);
  };

  const handleMemoChange = (subjectId, value) => {
    setAppState((prev) => ({
      ...prev,
      memos: { ...prev.memos, [subjectId]: value },
    }));
  };

  const handleSubmitChecklist = async (subject) => {
    const groups = CHECKLIST_TEMPLATES[subject.id] || [];
    const subjHws = appState.homeworks.filter((h) => h.subject === subject.id);

    const checklistSummary = groups.map((g) => {
      const items = g.items.map((text, idx) => ({
        text,
        checked: !!appState.checklist[`${g.id}_${idx}`],
      }));
      const checkedCount = items.filter((i) => i.checked).length;
      return {
        title: g.title,
        checkedCount,
        totalCount: items.length,
        items,
      };
    });

    const newSubmission = {
      id: `sub_${Date.now()}`,
      submittedAt: new Date().toISOString(),
      date: getTodayISO(),
      studentName: appState.profile.name,
      studentNickname: appState.profile.nickname,
      subjectId: subject.id,
      subjectName: subject.name,
      homeworkDoneCount: subjHws.filter((h) => h.done).length,
      homeworkTotalCount: subjHws.length,
      homeworks: subjHws.map((h) => ({ title: h.title, done: !!h.done })),
      checklistSummary,
      memo: appState.memos[subject.id] || '',
    };

    setAppState((prev) => ({
      ...prev,
      submissions: [newSubmission, ...prev.submissions],
    }));

    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase
        .from('submissions')
        .insert(mapSubmissionToRow(newSubmission));
      if (error) {
        console.error('제출 저장 오류:', error);
        showToast('로컬에는 저장되었으나 서버 전송 중 오류가 발생했습니다.');
        return;
      }
    }

    triggerPraise();
    showToast(
      isSupabaseConfigured
        ? `${subject.name} 숙제와 체크리스트가 선생님께 실시간 전송되었습니다!`
        : `${subject.name} 숙제와 체크리스트가 제출되었습니다!`
    );
  };

  const copySubmissionShareLink = async (submission) => {
    try {
      const payload = btoa(
        unescape(encodeURIComponent(JSON.stringify(submission)))
      );
      const baseUrl = window.location.href.split('?')[0];
      await navigator.clipboard.writeText(`${baseUrl}?sub=${payload}`);
      showToast('선생님께 보낼 제출 결과 링크가 복사되었습니다!');
    } catch {
      showToast('링크 복사에 실패했습니다.');
    }
  };

  const handleTeacherSubmit = async (e) => {
    e.preventDefault();
    if (!hwTitle.trim()) return;
    const newHw = {
      id: `hw_${Date.now()}`,
      subject: teacherSubject,
      date: hwDate || getTodayISO(),
      category: hwCategory,
      title: hwTitle.trim(),
      description: hwDesc.trim(),
      done: false,
    };

    setAppState((prev) => ({
      ...prev,
      homeworks: [newHw, ...prev.homeworks],
    }));
    setHwTitle('');
    setHwDesc('');

    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase.from('homeworks').insert(newHw);
      if (error) {
        console.error('숙제 전송 오류:', error);
        showToast('숙제 저장 중 오류가 발생했습니다.');
        return;
      }
    }

    showToast('오늘의 숙제가 학생에게 전송되었습니다!');
  };

  const deleteHomework = async (hwId) => {
    setAppState((prev) => ({
      ...prev,
      homeworks: prev.homeworks.filter((h) => h.id !== hwId),
    }));

    if (isSupabaseConfigured && supabase) {
      await supabase.from('homeworks').delete().eq('id', hwId);
    }

    showToast('숙제가 삭제되었습니다.');
  };

  const deleteSubmission = async (subId) => {
    setAppState((prev) => ({
      ...prev,
      submissions: prev.submissions.filter((s) => s.id !== subId),
    }));

    if (isSupabaseConfigured && supabase) {
      await supabase.from('submissions').delete().eq('id', subId);
    }

    showToast('제출 내역이 삭제되었습니다.');
  };

  const copyShareLink = async () => {
    try {
      const payload = btoa(
        unescape(encodeURIComponent(JSON.stringify(appState.homeworks)))
      );
      const baseUrl = window.location.href.split('?')[0];
      await navigator.clipboard.writeText(`${baseUrl}?hw=${payload}`);
      showToast('학생 전달용 숙제 링크가 복사되었습니다!');
    } catch {
      showToast('링크 복사에 실패했습니다.');
    }
  };

  const totalDoneHw = useMemo(
    () => appState.homeworks.filter((h) => h.done).length,
    [appState.homeworks]
  );

  if (editingProfile) {
    return (
      <section className="onboarding-wrap">
        <div className="onboarding-card">
          <div className="school-badge">🏫 설월여자고등학교 전용</div>
          <h1>오늘의 과외 숙제 &amp; 체크리스트</h1>
          <p>
            학교는 설월여자고등학교로 고정되어 있습니다.
            <br />
            이름과 별명을 입력하고 오늘의 학습을 시작하세요.
          </p>
          <form onSubmit={handleProfileSubmit}>
            <div className="form-group">
              <label htmlFor="school-input">학교 (고정)</label>
              <input
                id="school-input"
                className="input-control"
                type="text"
                value="설월여자고등학교"
                readOnly
              />
            </div>
            <div className="form-group">
              <label htmlFor="name-input">이름</label>
              <input
                id="name-input"
                className="input-control"
                type="text"
                placeholder="예: 한지우"
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                required
              />
            </div>
            <div className="form-group">
              <label htmlFor="nickname-input">별명</label>
              <input
                id="nickname-input"
                className="input-control"
                type="text"
                placeholder="예: 왕볼따구"
                value={nicknameInput}
                onChange={(e) => setNicknameInput(e.target.value)}
                required
              />
            </div>
            <button type="submit" className="btn btn-primary btn-block">
              학습 시작하기
            </button>
          </form>
        </div>
      </section>
    );
  }

  const activeSubject = SUBJECTS.find((s) => s.id === selectedSubjectId);
  const subjectHomeworks = appState.homeworks.filter(
    (h) => h.subject === selectedSubjectId
  );
  const subjectChecklistGroups = CHECKLIST_TEMPLATES[selectedSubjectId] || [];
  const latestSubjectSubmission = appState.submissions.find(
    (s) =>
      s.subjectId === selectedSubjectId &&
      s.studentName === appState.profile.name
  );

  return (
    <div>
      {praiseBanner && (
        <div key={praiseBanner.id} className="praise-banner" role="status">
          <span className="praise-sparkles">✨</span>
          <span>{praiseBanner.text}</span>
          <span className="praise-sparkles">👏</span>
        </div>
      )}

      {toastMsg && <div className="toast">{toastMsg}</div>}

      <header className="app-header">
        <div className="header-inner">
          <div className="user-meta">
            <span className="school-pill">설월여자고등학교</span>
            {isTeacher && <span className="teacher-badge">교사 모드</span>}
            <span className="user-greeting">
              {appState.profile.name} ({appState.profile.nickname})
            </span>
            <button
              type="button"
              className="edit-profile-btn"
              onClick={() => {
                setNameInput(appState.profile.name);
                setNicknameInput(appState.profile.nickname);
                setEditingProfile(true);
              }}
            >
              정보 수정
            </button>
            <span
              className="edit-profile-btn"
              style={{
                borderColor: isSupabaseConfigured ? '#a7f3d0' : '#e2e8f0',
                color: isSupabaseConfigured ? '#059669' : '#64748b',
                cursor: isSupabaseConfigured ? 'pointer' : 'default',
              }}
              onClick={() => isSupabaseConfigured && fetchCloudData()}
              title={
                isSupabaseConfigured
                  ? '클릭하여 최신 데이터 새로고침'
                  : 'Supabase 환경변수가 아직 설정되지 않아 로컬 모드로 동작 중'
              }
            >
              {isSupabaseConfigured
                ? syncing
                  ? '🔄 동기화 중...'
                  : '☁️ 실시간 동기화'
                : '💾 로컬 저장 모드'}
            </span>
          </div>

          {isTeacher && (
            <div className="mode-switch" role="tablist" aria-label="앱 모드 전환">
              <button
                type="button"
                className={`mode-btn ${mode === 'teacher' ? 'active' : ''}`}
                onClick={() => setMode('teacher')}
              >
                교사용 (제출 확인·전송)
              </button>
              <button
                type="button"
                className={`mode-btn ${mode === 'student' ? 'active' : ''}`}
                onClick={() => setMode('student')}
              >
                학생 화면 미리보기
              </button>
            </div>
          )}
        </div>
      </header>

      <main className="container">
        {mode === 'student' && !selectedSubjectId && (
          <section>
            <div className="hero-banner">
              <div>
                <h2>
                  {appState.profile.nickname}님, 오늘의 과목별 숙제를 확인해
                  보세요!
                </h2>
                <div className="hero-date">
                  오늘 날짜: {formatKoreanDate(getTodayISO())}
                </div>
              </div>
              <div className="overall-stat">
                <div>
                  <div
                    style={{
                      fontSize: '12px',
                      color: 'var(--text-muted)',
                      fontWeight: 700,
                    }}
                  >
                    오늘 숙제 완료
                  </div>
                  <div className="stat-num">
                    {totalDoneHw} / {appState.homeworks.length}
                  </div>
                </div>
              </div>
            </div>

            <div className="subject-grid">
              {SUBJECTS.map((subj) => {
                const subjHws = appState.homeworks.filter(
                  (h) => h.subject === subj.id
                );
                const pending = subjHws.filter((h) => !h.done).length;
                let badgeClass = 'hw-badge';
                let badgeText = '숙제 없음';
                if (subjHws.length > 0 && pending > 0) {
                  badgeClass += ' has-pending';
                  badgeText = `남은 숙제 ${pending}개`;
                } else if (subjHws.length > 0 && pending === 0) {
                  badgeClass += ' all-done';
                  badgeText = '오늘 숙제 완료!';
                }

                const groups = CHECKLIST_TEMPLATES[subj.id] || [];
                let totalCl = 0;
                let checkedCl = 0;
                groups.forEach((g) => {
                  totalCl += g.items.length;
                  g.items.forEach((_, idx) => {
                    if (appState.checklist[`${g.id}_${idx}`]) checkedCl++;
                  });
                });

                return (
                  <button
                    key={subj.id}
                    type="button"
                    className="subject-card"
                    style={{
                      '--subject-color': subj.color,
                      '--subject-soft': subj.soft,
                    }}
                    onClick={() => {
                      setSelectedSubjectId(subj.id);
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                  >
                    <div className="subject-top">
                      <div className="subject-icon">{subj.icon}</div>
                      <span className={badgeClass}>{badgeText}</span>
                    </div>
                    <div>
                      <div className="subject-name">{subj.name}</div>
                      <div className="subject-sub">{subj.desc}</div>
                    </div>
                    <div
                      style={{
                        fontSize: '12.5px',
                        color: 'var(--text-muted)',
                        fontWeight: 600,
                        marginTop: 'auto',
                      }}
                    >
                      체크리스트 {checkedCl} / {totalCl} 완료
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {mode === 'student' && selectedSubjectId && activeSubject && (
          <section>
            <div className="detail-header">
              <div className="detail-title-wrap">
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setSelectedSubjectId(null)}
                >
                  ← 과목 선택
                </button>
                <h2>
                  {activeSubject.icon} {activeSubject.name}
                </h2>
              </div>
            </div>

            <div className="detail-layout">
              <div>
                <div className="section-card">
                  <div className="section-head">
                    <h3>📌 오늘의 숙제</h3>
                    <span
                      className={`cl-count ${
                        subjectHomeworks.length > 0 &&
                        subjectHomeworks.every((h) => h.done)
                          ? 'complete'
                          : ''
                      }`}
                    >
                      {subjectHomeworks.filter((h) => h.done).length} /{' '}
                      {subjectHomeworks.length} 완료
                    </span>
                  </div>

                  {subjectHomeworks.length === 0 ? (
                    <div className="empty-box">
                      아직 전송된 {activeSubject.name} 숙제가 없습니다.
                    </div>
                  ) : (
                    <div className="hw-list">
                      {subjectHomeworks.map((hw) => (
                        <label
                          key={hw.id}
                          className={`hw-item ${hw.done ? 'done' : ''}`}
                          style={{ cursor: 'pointer' }}
                        >
                          <input
                            type="checkbox"
                            className="custom-check"
                            checked={!!hw.done}
                            onChange={() => toggleHomeworkDone(hw.id)}
                          />
                          <div className="hw-body">
                            <div className="hw-meta-row">
                              <span className="hw-tag">
                                {hw.category || activeSubject.name}
                              </span>
                              <span className="hw-date-tag">
                                {formatKoreanDate(hw.date)}
                              </span>
                            </div>
                            <div className="hw-title">{hw.title}</div>
                            {hw.description && (
                              <div className="hw-desc">{hw.description}</div>
                            )}
                          </div>
                        </label>
                      ))}
                    </div>
                  )}
                </div>

                <div className="section-card">
                  <div className="section-head">
                    <h3>📝 수업 전 질문 &amp; 막힌 지점 메모</h3>
                  </div>
                  <textarea
                    className="memo-area"
                    value={appState.memos[selectedSubjectId] || ''}
                    onChange={(e) =>
                      handleMemoChange(selectedSubjectId, e.target.value)
                    }
                    placeholder="예: 수학의 바이블 p.84 유제 3번 - 치환까지는 했는데 범위 설정에서 막혔습니다."
                  />
                </div>
              </div>

              <div>
                <div className="section-card">
                  <div className="section-head">
                    <h3>✅ 숙제할 때 꼭 확인해야 하는 체크리스트</h3>
                  </div>

                  {subjectChecklistGroups.map((group) => {
                    const total = group.items.length;
                    const checkedCount = group.items.filter(
                      (_, idx) => appState.checklist[`${group.id}_${idx}`]
                    ).length;
                    const pct = total
                      ? Math.round((checkedCount / total) * 100)
                      : 0;
                    const isComplete = total > 0 && checkedCount === total;

                    return (
                      <div key={group.id} className="checklist-group">
                        <div className="cl-header">
                          <div className="cl-title">{group.title}</div>
                          <div className="cl-actions">
                            <span
                              className={`cl-count ${
                                isComplete ? 'complete' : ''
                              }`}
                            >
                              {checkedCount} / {total} ({pct}%)
                            </span>
                            <button
                              type="button"
                              className="reset-btn"
                              onClick={() => resetChecklistGroup(group)}
                            >
                              초기화
                            </button>
                          </div>
                        </div>
                        <div className="progress-track">
                          <div
                            className={`progress-fill ${
                              isComplete ? 'complete' : ''
                            }`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <div className="cl-items">
                          {group.items.map((text, idx) => {
                            const key = `${group.id}_${idx}`;
                            const isChecked = !!appState.checklist[key];
                            return (
                              <label
                                key={key}
                                className={`cl-item ${
                                  isChecked ? 'checked' : ''
                                }`}
                              >
                                <input
                                  type="checkbox"
                                  className="custom-check"
                                  checked={isChecked}
                                  onChange={() => toggleChecklistItem(key)}
                                />
                                <span className="cl-text">
                                  {renderHighlightedText(text)}
                                </span>
                              </label>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}

                  <div className="submit-card">
                    <div className="submit-info">
                      <h4>📮 오늘의 숙제 체크리스트 제출하기</h4>
                      <p>
                        {latestSubjectSubmission
                          ? `최근 제출: ${formatDateTime(
                              latestSubjectSubmission.submittedAt
                            )}`
                          : '체크를 마쳤다면 선생님께 오늘의 학습 결과를 제출하세요.'}
                      </p>
                    </div>
                    <div className="submit-actions">
                      <button
                        type="button"
                        className="btn btn-primary"
                        onClick={() => handleSubmitChecklist(activeSubject)}
                      >
                        제출하기
                      </button>
                      {!isSupabaseConfigured && latestSubjectSubmission && (
                        <button
                          type="button"
                          className="btn btn-secondary"
                          onClick={() =>
                            copySubmissionShareLink(latestSubjectSubmission)
                          }
                        >
                          선생님 전달 링크 복사
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </section>
        )}

        {mode === 'teacher' && isTeacher && (
          <section>
            <div className="hero-banner" style={{ marginBottom: '20px' }}>
              <div>
                <h2>👩‍🏫 고승주 선생님 전용 관리 페이지</h2>
                <div className="hero-date">
                  학생이 제출한 체크리스트 확인 및 오늘의 숙제 전송
                </div>
              </div>
              <div className="mode-switch">
                <button
                  type="button"
                  className={`mode-btn ${
                    teacherTab === 'submissions' ? 'active' : ''
                  }`}
                  onClick={() => setTeacherTab('submissions')}
                >
                  📥 제출 내역 확인 ({appState.submissions.length})
                </button>
                <button
                  type="button"
                  className={`mode-btn ${teacherTab === 'send' ? 'active' : ''}`}
                  onClick={() => setTeacherTab('send')}
                >
                  📤 숙제 전송 및 관리
                </button>
              </div>
            </div>

            {teacherTab === 'submissions' ? (
              <div className="section-card">
                <div className="section-head">
                  <h3>📥 학생이 제출한 오늘의 숙제 &amp; 체크리스트</h3>
                  <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                    {isSupabaseConfigured && (
                      <button
                        type="button"
                        className="reset-btn"
                        onClick={fetchCloudData}
                      >
                        🔄 새로고침
                      </button>
                    )}
                    <span className="cl-count">
                      총 {appState.submissions.length}건
                    </span>
                  </div>
                </div>

                {appState.submissions.length === 0 ? (
                  <div className="empty-box">
                    아직 제출된 체크리스트가 없습니다.
                    <br />
                    학생이 숙제 체크리스트에서 &lsquo;제출하기&rsquo;를 누르면
                    이곳에 표시됩니다.
                  </div>
                ) : (
                  appState.submissions.map((sub) => {
                    const isExpanded = expandedSubId === sub.id;
                    return (
                      <div key={sub.id} className="submission-card">
                        <div className="submission-header">
                          <div>
                            <span className="hw-tag">{sub.subjectName}</span>
                            <span
                              className="submission-student"
                              style={{ marginLeft: '8px' }}
                            >
                              {sub.studentName} ({sub.studentNickname})
                            </span>
                            <span
                              className="hw-date-tag"
                              style={{ marginLeft: '10px' }}
                            >
                              제출 시각: {formatDateTime(sub.submittedAt)}
                            </span>
                          </div>
                          <div style={{ display: 'flex', gap: '8px' }}>
                            <button
                              type="button"
                              className="reset-btn"
                              onClick={() =>
                                setExpandedSubId(isExpanded ? null : sub.id)
                              }
                            >
                              {isExpanded ? '접기' : '상세 보기'}
                            </button>
                            <button
                              type="button"
                              className="delete-btn"
                              onClick={() => deleteSubmission(sub.id)}
                            >
                              삭제
                            </button>
                          </div>
                        </div>

                        <div className="submission-stats">
                          <span className="cl-count">
                            오늘의 숙제: {sub.homeworkDoneCount} /{' '}
                            {sub.homeworkTotalCount} 완료
                          </span>
                          {(sub.checklistSummary || []).map((grp, i) => (
                            <span
                              key={i}
                              className={`cl-count ${
                                grp.totalCount > 0 &&
                                grp.checkedCount === grp.totalCount
                                  ? 'complete'
                                  : ''
                              }`}
                            >
                              {grp.title}: {grp.checkedCount} / {grp.totalCount}
                            </span>
                          ))}
                        </div>

                        {sub.memo && (
                          <div className="submission-memo">
                            <strong>📝 학생 질문 메모:</strong> {sub.memo}
                          </div>
                        )}

                        {isExpanded && (
                          <div className="submission-detail-box">
                            {sub.homeworks && sub.homeworks.length > 0 && (
                              <div style={{ marginBottom: '10px' }}>
                                <strong>📌 오늘의 숙제 체크 상태</strong>
                                <ul
                                  style={{
                                    paddingLeft: '18px',
                                    marginTop: '4px',
                                  }}
                                >
                                  {sub.homeworks.map((h, idx) => (
                                    <li key={idx}>
                                      {h.done ? '✅' : '⬜'} {h.title}
                                    </li>
                                  ))}
                                </ul>
                              </div>
                            )}

                            {(sub.checklistSummary || []).map((grp, gIdx) => (
                              <div key={gIdx} style={{ marginBottom: '10px' }}>
                                <strong>
                                  {grp.title} ({grp.checkedCount}/
                                  {grp.totalCount})
                                </strong>
                                <ul
                                  style={{
                                    paddingLeft: '18px',
                                    marginTop: '4px',
                                  }}
                                >
                                  {grp.items.map((item, iIdx) => (
                                    <li
                                      key={iIdx}
                                      style={{
                                        color: item.checked
                                          ? 'var(--success)'
                                          : 'var(--text-light)',
                                      }}
                                    >
                                      {item.checked ? '✅' : '⬜'} {item.text}
                                    </li>
                                  ))}
                                </ul>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            ) : (
              <div className="teacher-grid">
                <div className="section-card">
                  <div className="section-head">
                    <h3>📤 오늘의 숙제 전송하기</h3>
                  </div>
                  <form onSubmit={handleTeacherSubmit}>
                    <div className="form-group">
                      <label>과목 영역 선택</label>
                      <div className="subject-pills">
                        {SUBJECTS.map((subj) => (
                          <button
                            key={subj.id}
                            type="button"
                            className={`subject-pill-btn ${
                              teacherSubject === subj.id ? 'active' : ''
                            }`}
                            onClick={() => setTeacherSubject(subj.id)}
                          >
                            {subj.icon} {subj.name}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="form-group">
                      <label htmlFor="hw-date">숙제 날짜</label>
                      <input
                        id="hw-date"
                        type="date"
                        className="input-control"
                        value={hwDate}
                        onChange={(e) => setHwDate(e.target.value)}
                        required
                      />
                    </div>
                    <div className="form-group">
                      <label htmlFor="hw-cat">체크리스트 유형 (태그)</label>
                      <select
                        id="hw-cat"
                        className="input-control"
                        value={hwCategory}
                        onChange={(e) => setHwCategory(e.target.value)}
                      >
                        {(CHECKLIST_TEMPLATES[teacherSubject] || []).map(
                          (g) => (
                            <option key={g.id} value={g.title}>
                              {g.title}
                            </option>
                          )
                        )}
                      </select>
                    </div>
                    <div className="form-group">
                      <label htmlFor="hw-title">숙제 제목</label>
                      <input
                        id="hw-title"
                        type="text"
                        className="input-control"
                        placeholder="예: 첫 문제풀이"
                        value={hwTitle}
                        onChange={(e) => setHwTitle(e.target.value)}
                        required
                      />
                    </div>
                    <div className="form-group">
                      <label htmlFor="hw-desc">세부 설명</label>
                      <textarea
                        id="hw-desc"
                        rows={3}
                        className="input-control"
                        placeholder="예: 꼼꼼한 문제풀이 및 채점관리(동그라미, 세모, 별표 표시)"
                        value={hwDesc}
                        onChange={(e) => setHwDesc(e.target.value)}
                      />
                    </div>
                    <button type="submit" className="btn btn-primary btn-block">
                      학생에게 숙제 전송하기
                    </button>
                  </form>

                  {!isSupabaseConfigured && (
                    <div className="share-box">
                      <strong>💡 다른 기기(학생 폰/태블릿)로 전송하기</strong>
                      <p
                        style={{
                          margin: '6px 0 10px',
                          color: 'var(--text-muted)',
                        }}
                      >
                        Supabase 연결 전에도 링크를 복사해 학생에게 보낼 수
                        있습니다.
                      </p>
                      <button
                        type="button"
                        className="btn btn-secondary"
                        style={{ width: '100%' }}
                        onClick={copyShareLink}
                      >
                        공유 링크 복사하기
                      </button>
                    </div>
                  )}
                </div>

                <div className="section-card">
                  <div className="section-head">
                    <h3>📋 전송한 숙제 목록</h3>
                    <span className="cl-count">
                      {appState.homeworks.length}건
                    </span>
                  </div>
                  {appState.homeworks.length === 0 ? (
                    <div className="empty-box">전송된 숙제가 없습니다.</div>
                  ) : (
                    appState.homeworks.map((hw) => {
                      const subj =
                        SUBJECTS.find((s) => s.id === hw.subject) || SUBJECTS[0];
                      return (
                        <div key={hw.id} className="sent-item">
                          <div className="sent-item-top">
                            <div>
                              <span className="hw-tag">{subj.name}</span>
                              <span
                                className="hw-date-tag"
                                style={{ marginLeft: '6px' }}
                              >
                                {formatKoreanDate(hw.date)}
                              </span>
                            </div>
                            <button
                              type="button"
                              className="delete-btn"
                              onClick={() => deleteHomework(hw.id)}
                            >
                              삭제
                            </button>
                          </div>
                          <div
                            style={{
                              fontWeight: 700,
                              fontSize: '15px',
                              marginBottom: '2px',
                            }}
                          >
                            {hw.title}
                          </div>
                          <div
                            style={{
                              fontSize: '13px',
                              color: 'var(--text-muted)',
                            }}
                          >
                            {hw.description || hw.category}{' '}
                            {hw.done ? '· ✅ 학생 완료' : '· ⏳ 진행중'}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            )}
          </section>
        )}
      </main>
    </div>
  );
}
