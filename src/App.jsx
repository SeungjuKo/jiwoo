import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { SUBJECTS } from './data/checklists';
import { checkIsTeacher } from './constants';
import {
  getCurrentSessionProfile,
  signOutAccount,
  updateCurrentProfile,
} from './lib/auth';
import { isSupabaseConfigured, supabase } from './lib/supabase';
import { useAppData } from './hooks/useAppData';
import { useFeedback } from './hooks/useFeedback';
import { useHashRoute } from './hooks/useHashRoute';
import { useTheme } from './hooks/useTheme';
import { getActiveHomeworks } from './lib/homework';
import { buildShareUrl } from './lib/share';
import AppHeader from './components/AppHeader';
import AuthScreen from './components/AuthScreen';
import FeedbackLayer from './components/FeedbackLayer';
import PhotoLightbox from './components/PhotoLightbox';
import ProfileModal from './components/ProfileModal';
import StudentDashboard from './components/student/StudentDashboard';
import SubjectDetail from './components/student/SubjectDetail';
import SubmitComplete from './components/student/SubmitComplete';

const ProblemTracker = lazy(() => import('./components/student/ProblemTracker'));
const SubmissionHistory = lazy(() => import('./components/student/SubmissionHistory'));
const WeeklyReport = lazy(() => import('./components/student/WeeklyReport'));
const SharedReportView = lazy(() => import('./components/student/SharedReportView'));
const TeacherPanel = lazy(() => import('./components/teacher/TeacherPanel'));

const TEACHER_TABS = ['submissions', 'problems', 'lessons', 'students', 'send', 'settings'];
const STUDENT_SECTIONS = ['subject', 'history', 'problems', 'report'];
const notificationsSupported = typeof window !== 'undefined' && 'Notification' in window;

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    window.prompt('아래 내용을 길게 눌러 복사하세요.', text);
    return false;
  }
}

function useOnlineStatus() {
  const [online, setOnline] = useState(() => navigator.onLine);
  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, []);
  return online;
}

export default function App() {
  const feedback = useFeedback();
  const { triggerPraise, showToast } = feedback;
  const { segments, navigate } = useHashRoute();
  const { isDark, toggleTheme } = useTheme();
  const online = useOnlineStatus();

  const [profile, setProfile] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [editingProfile, setEditingProfile] = useState(false);
  const [lightboxPhoto, setLightboxPhoto] = useState(null);
  const [submittedResult, setSubmittedResult] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const [notificationPermission, setNotificationPermission] = useState(() =>
    notificationsSupported ? Notification.permission : 'unsupported'
  );

  // 초기 세션 복원 + Auth 상태 구독
  useEffect(() => {
    let active = true;
    getCurrentSessionProfile()
      .then((prof) => {
        if (active) setProfile(prof);
      })
      .catch((err) => console.error('세션 복원 오류:', err))
      .finally(() => {
        if (active) setAuthLoading(false);
      });

    if (!isSupabaseConfigured || !supabase) return () => { active = false; };

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT') {
        setProfile(null);
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  const isTeacherRef = useRef(false);
  const handleNewHomework = useCallback(
    (hw) => {
      if (isTeacherRef.current) return;
      const subj = SUBJECTS.find((s) => s.id === hw.subject);
      const label = `${subj ? subj.name : ''} 새 숙제: ${hw.title}`;
      showToast(`📬 ${label}`);
      if (notificationsSupported && Notification.permission === 'granted' && document.hidden) {
        try {
          new Notification('새 숙제가 도착했어요!', { body: label, icon: '/icon-192.png' });
        } catch (e) {
          console.warn('알림 표시 실패:', e);
        }
      }
    },
    [showToast]
  );

  const data = useAppData({ profile, notify: showToast, onNewHomework: handleNewHomework });
  const {
    state,
    isTeacher,
    today,
    checklistTemplates,
    visibleHomeworks,
    myDoneIds,
    todayChecklist,
    myState,
    mySubmissions,
    myProblems,
    myLessonLogs,
    myExamRecords,
    myNextLesson,
  } = data;
  isTeacherRef.current = isTeacher;

  /* -------------------------------- 라우팅 -------------------------------- */
  const [section, param, extra] = segments;
  const isTeacherView = section === 'teacher';
  const isPublicSharedReport = section === 'shared-report' && Boolean(param);

  useEffect(() => {
    if (!profile || isPublicSharedReport) return;
    if (isTeacherView && !isTeacher) {
      navigate('/', { replace: true });
    } else if (isTeacherView && !TEACHER_TABS.includes(param)) {
      navigate('/teacher/submissions', { replace: true });
    } else if (section === 'subject' && !SUBJECTS.some((s) => s.id === param)) {
      navigate('/', { replace: true });
    } else if (section === 'subject' && extra === 'complete' && !submittedResult) {
      navigate(`/subject/${param}`, { replace: true });
    } else if (section && section !== 'teacher' && !STUDENT_SECTIONS.includes(section)) {
      navigate('/', { replace: true });
    }
  }, [profile, isPublicSharedReport, isTeacherView, isTeacher, section, param, extra, submittedResult, navigate]);

  const initialRedirectUser = useRef(null);
  useEffect(() => {
    if (!profile || initialRedirectUser.current === profile.id) return;
    initialRedirectUser.current = profile.id;
    if (checkIsTeacher(profile) && !section) {
      navigate('/teacher/submissions', { replace: true });
    }
  }, [profile, section, navigate]);

  /* -------------------------------- 핸들러 -------------------------------- */
  const handleAuthenticated = (nextProfile, isSignup) => {
    setProfile(nextProfile);
    setSubmittedResult(null);
    showToast(
      isSignup
        ? `${nextProfile.nickname}님, 환영합니다!`
        : `${nextProfile.nickname}님, 다시 오셨군요!`
    );
    navigate(checkIsTeacher(nextProfile) ? '/teacher/submissions' : '/', { replace: true });
  };

  const handleSaveProfile = async (values) => {
    const updated = await updateCurrentProfile(profile, values);
    setProfile(updated);
    showToast('이름과 별명이 수정되었습니다.');
  };

  const handleSignOut = async () => {
    const ok = await feedback.confirm({
      title: '로그아웃할까요?',
      message: '다음에 같은 아이디와 비밀번호로 로그인하면 기록을 그대로 이어갈 수 있습니다.',
      confirmText: '로그아웃',
    });
    if (!ok) return;
    await signOutAccount();
    setProfile(null);
    setSubmittedResult(null);
    navigate('/', { replace: true });
  };

  const handleToggleHomework = async (hwId) => {
    const nextDone = await data.toggleHomeworkDone(hwId);
    if (nextDone) triggerPraise();
  };

  const handleToggleChecklist = (key) => {
    if (data.toggleChecklistItem(key)) triggerPraise();
  };

  const handleResetGroup = async (group) => {
    const ok = await feedback.confirm({
      title: '체크리스트를 초기화할까요?',
      message: `'${group.title}'의 오늘 체크 기록이 모두 해제됩니다.`,
      confirmText: '초기화',
      danger: true,
    });
    if (!ok) return;
    data.resetChecklistGroup(group);
    showToast(`'${group.title}' 체크리스트가 초기화되었습니다.`);
  };

  const handleSubmit = async (subject, subjectHomeworks, options) => {
    if (submitting) return;
    setSubmitting(true);
    const { submission, ok } = await data.submitChecklist(
      subject,
      getActiveHomeworks(subjectHomeworks, today, myDoneIds),
      options
    );
    setSubmitting(false);
    if (ok) triggerPraise();
    setSubmittedResult(submission);
    navigate(`/subject/${subject.id}/complete`);
  };

  const handleRetry = async (subId) => {
    const ok = await data.retrySubmission(subId);
    showToast(
      ok
        ? '제출 내용이 선생님께 전송되었습니다!'
        : '아직 전송하지 못했습니다. 인터넷 연결을 확인해 주세요.'
    );
    if (ok && submittedResult?.id === subId) {
      setSubmittedResult((prev) => ({ ...prev, syncStatus: 'synced' }));
      triggerPraise();
    }
  };

  const handleCopySubmissionLink = async (submission) => {
    // eslint-disable-next-line no-unused-vars
    const { syncStatus, photos, ...payload } = submission;
    if (await copyText(buildShareUrl('sub', payload))) {
      showToast('선생님께 보낼 제출 결과 링크가 복사되었습니다!');
    }
  };

  const handleCopyHomeworkLink = async () => {
    const payload = state.homeworks.filter((h) => h.date >= today);
    const list = payload.length > 0 ? payload : state.homeworks.slice(0, 20);
    if (await copyText(buildShareUrl('hw', list))) {
      showToast('학생 전달용 숙제 링크가 복사되었습니다!');
    }
  };

  const handleCopyReportText = async (text) => {
    if (await copyText(text)) {
      showToast('주간 학습 리포트 요약이 복사되었습니다!');
    }
  };

  const handleEnableNotifications = async () => {
    if (!notificationsSupported) return;
    const result = await Notification.requestPermission();
    setNotificationPermission(result);
    showToast(result === 'granted' ? '새 숙제 알림이 켜졌어요!' : '알림 권한이 허용되지 않았어요.');
  };

  const handleDeleteProblem = async (p) => {
    const ok = await feedback.confirm({
      title: '문제 기록을 삭제할까요?',
      message: `'${p.location}' 기록이 삭제됩니다.`,
      confirmText: '삭제',
      danger: true,
    });
    if (!ok) return;
    if (await data.deleteProblem(p.id)) showToast('문제 기록이 삭제되었습니다.');
  };

  const handleDeleteExam = async (ex) => {
    const ok = await feedback.confirm({
      title: '시험 기록을 삭제할까요?',
      message: `'${ex.title}' 기록이 삭제됩니다.`,
      confirmText: '삭제',
      danger: true,
    });
    if (!ok) return;
    if (await data.deleteExamRecord(ex.id)) showToast('시험 기록이 삭제되었습니다.');
  };

  /* -------------------------------- 렌더링 -------------------------------- */
  const activeSubject = section === 'subject' ? SUBJECTS.find((s) => s.id === param) : null;
  const subjectHomeworks = useMemo(
    () => (activeSubject ? visibleHomeworks.filter((h) => h.subject === activeSubject.id) : []),
    [activeSubject, visibleHomeworks]
  );

  if (isPublicSharedReport) {
    return (
      <Suspense
        fallback={
          <section className="onboarding-wrap">
            <div className="onboarding-card" style={{ textAlign: 'center' }}>
              <p style={{ marginBottom: 0 }}>주간 학습 리포트를 불러오는 중...</p>
            </div>
          </section>
        }
      >
        <SharedReportView reportId={param.split('?')[0]} />
      </Suspense>
    );
  }

  if (authLoading) {
    return (
      <section className="onboarding-wrap">
        <div className="onboarding-card" style={{ textAlign: 'center' }}>
          <p style={{ marginBottom: 0 }}>로그인 정보를 확인하는 중...</p>
        </div>
      </section>
    );
  }

  if (!profile) {
    return (
      <>
        <FeedbackLayer
          praise={null}
          toast={feedback.toast}
          onDismissToast={feedback.dismissToast}
          confirmState={feedback.confirmState}
          onResolveConfirm={feedback.resolveConfirm}
        />
        <AuthScreen cloud={data.cloud} onAuthenticated={handleAuthenticated} />
      </>
    );
  }

  const unresolvedProblemsCount = myProblems.filter((p) => !p.resolved).length;

  let content = null;
  if (isTeacherView && isTeacher) {
    content = (
      <TeacherPanel
        profile={profile}
        tab={TEACHER_TABS.includes(param) ? param : 'submissions'}
        showComplete={extra === 'complete'}
        data={data}
        feedback={feedback}
        navigate={navigate}
        onCopyShareLink={handleCopyHomeworkLink}
        onCopyText={handleCopyReportText}
        onOpenPhoto={setLightboxPhoto}
      />
    );
  } else if (section === 'history') {
    content = (
      <SubmissionHistory
        today={today}
        submissions={mySubmissions}
        lessonLogs={myLessonLogs}
        onBack={() => navigate('/')}
        onOpenPhoto={setLightboxPhoto}
      />
    );
  } else if (section === 'problems') {
    content = (
      <ProblemTracker
        studentId={profile.id}
        problems={myProblems}
        isTeacherView={false}
        onAdd={async (values) => {
          const ok = await data.addProblem(values);
          if (ok) showToast('문제 기록이 추가되었습니다.');
          return ok;
        }}
        onToggleResolved={async (id) => {
          const resolved = await data.toggleProblemResolved(id);
          if (resolved) triggerPraise();
        }}
        onDelete={handleDeleteProblem}
        onOpenPhoto={setLightboxPhoto}
        onNotify={showToast}
        onBack={() => navigate('/')}
      />
    );
  } else if (section === 'report') {
    content = (
      <WeeklyReport
        studentId={profile.id}
        studentName={profile.name}
        studentNickname={profile.nickname}
        today={today}
        homeworks={visibleHomeworks}
        doneIds={myDoneIds}
        submissions={mySubmissions}
        problems={myProblems}
        lessonLogs={myLessonLogs}
        examRecords={myExamRecords}
        onAddExam={async (values) => {
          const ok = await data.addExamRecord(values);
          if (ok) showToast('시험 기록이 저장되었습니다.');
          return ok;
        }}
        onDeleteExam={handleDeleteExam}
        onBack={() => navigate('/')}
        onCopySummary={handleCopyReportText}
        onNotify={showToast}
      />
    );
  } else if (activeSubject && extra === 'complete' && submittedResult) {
    content = (
      <SubmitComplete
        result={submittedResult}
        onRetry={() => handleRetry(submittedResult.id)}
        onBackToSubjects={() => {
          setSubmittedResult(null);
          navigate('/');
        }}
        onBackToChecklist={() => {
          setSubmittedResult(null);
          navigate(`/subject/${activeSubject.id}`, { replace: true });
        }}
      />
    );
  } else if (activeSubject) {
    content = (
      <SubjectDetail
        subject={activeSubject}
        studentId={profile.id}
        today={today}
        homeworks={subjectHomeworks}
        doneIds={myDoneIds}
        checklistGroups={checklistTemplates[activeSubject.id] || []}
        todayChecklist={todayChecklist}
        memo={myState.memos[activeSubject.id] || ''}
        submissions={mySubmissions.filter((s) => s.subjectId === activeSubject.id)}
        cloud={data.cloud}
        submitting={submitting}
        onBack={() => navigate('/')}
        onToggleHomework={handleToggleHomework}
        onToggleChecklist={handleToggleChecklist}
        onResetGroup={handleResetGroup}
        onMemoChange={(value) => data.setMemo(activeSubject.id, value)}
        onSubmit={(opts) => handleSubmit(activeSubject, subjectHomeworks, opts)}
        onRetry={handleRetry}
        onCopyShareLink={handleCopySubmissionLink}
        onOpenPhoto={setLightboxPhoto}
        onNotify={showToast}
      />
    );
  } else {
    content = (
      <StudentDashboard
        profile={profile}
        today={today}
        homeworks={visibleHomeworks}
        doneIds={myDoneIds}
        checklistTemplates={checklistTemplates}
        todayChecklist={todayChecklist}
        submissions={mySubmissions}
        nextLesson={myNextLesson}
        notificationPermission={data.cloud ? notificationPermission : 'unsupported'}
        onEnableNotifications={handleEnableNotifications}
        onEditProfile={() => setEditingProfile(true)}
        onOpenSubject={(id) => navigate(`/subject/${id}`)}
        onNavigate={navigate}
      />
    );
  }

  return (
    <div>
      <a
        href="#main-content"
        className="skip-link no-print"
        onClick={(e) => {
          e.preventDefault();
          document.getElementById('main-content')?.focus();
        }}
      >
        본문으로 바로가기
      </a>
      <FeedbackLayer
        praise={feedback.praise}
        toast={feedback.toast}
        onDismissToast={feedback.dismissToast}
        confirmState={feedback.confirmState}
        onResolveConfirm={feedback.resolveConfirm}
      />
      {editingProfile && (
        <ProfileModal
          profile={profile}
          onSave={handleSaveProfile}
          onPasswordChanged={() => showToast('비밀번호가 변경되었습니다.')}
          onClose={() => setEditingProfile(false)}
        />
      )}
      <PhotoLightbox photo={lightboxPhoto} onClose={() => setLightboxPhoto(null)} />
      <AppHeader
        profile={profile}
        isTeacher={isTeacher}
        isTeacherView={isTeacherView}
        currentSection={section}
        cloud={data.cloud}
        syncing={data.syncing}
        online={online}
        unresolvedProblemsCount={unresolvedProblemsCount}
        isDark={isDark}
        onToggleTheme={toggleTheme}
        onEditProfile={() => setEditingProfile(true)}
        onSignOut={handleSignOut}
        onRefresh={data.refresh}
        onNavigate={navigate}
      />
      <main id="main-content" className="container" tabIndex={-1}>
        <Suspense
          fallback={
            <div className="section-card">
              <div className="empty-box">화면을 불러오는 중...</div>
            </div>
          }
        >
          {content}
        </Suspense>
      </main>
    </div>
  );
}
