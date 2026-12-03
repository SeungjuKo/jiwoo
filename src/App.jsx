import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { SUBJECTS } from './data/checklists';
import { checkIsTeacher } from './constants';
import { useAppData } from './hooks/useAppData';
import { useFeedback } from './hooks/useFeedback';
import { useHashRoute } from './hooks/useHashRoute';
import { getActiveHomeworks } from './lib/homework';
import { buildShareUrl } from './lib/share';
import AppHeader from './components/AppHeader';
import FeedbackLayer from './components/FeedbackLayer';
import Onboarding from './components/Onboarding';
import StudentDashboard from './components/student/StudentDashboard';
import SubjectDetail from './components/student/SubjectDetail';
import SubmitComplete from './components/student/SubmitComplete';
import TeacherPanel from './components/teacher/TeacherPanel';

const TEACHER_TABS = ['submissions', 'students', 'send'];
const notificationsSupported = typeof window !== 'undefined' && 'Notification' in window;

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // 클립보드 권한이 없는 환경(일부 인앱 브라우저 등)에서는 직접 복사할 수 있게 보여준다.
    window.prompt('아래 링크를 길게 눌러 복사하세요.', text);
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
  const online = useOnlineStatus();
  const [notificationPermission, setNotificationPermission] = useState(() =>
    notificationsSupported ? Notification.permission : 'unsupported'
  );

  const isTeacherRef = useRef(false);
  const handleNewHomework = useCallback(
    (hw) => {
      if (isTeacherRef.current) return;
      const subj = SUBJECTS.find((s) => s.id === hw.subject);
      const label = `${subj ? subj.name : ''} 새 숙제: ${hw.title}`;
      showToast(`📬 ${label}`);
      if (notificationsSupported && Notification.permission === 'granted' && document.hidden) {
        try {
          new Notification('새 숙제가 도착했어요!', { body: label, icon: '/icon.svg' });
        } catch (e) {
          console.warn('알림 표시 실패:', e);
        }
      }
    },
    [showToast]
  );

  const data = useAppData({ notify: showToast, onNewHomework: handleNewHomework });
  const { state, isTeacher, today, myDoneIds, todayChecklist, myState, mySubmissions } = data;
  isTeacherRef.current = isTeacher;

  const [editingProfile, setEditingProfile] = useState(
    () => !(state.profile.name && state.profile.nickname)
  );
  const [submittedResult, setSubmittedResult] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  /* -------------------------------- 라우팅 -------------------------------- */
  const [section, param, extra] = segments;
  const isTeacherView = section === 'teacher';

  useEffect(() => {
    if (editingProfile) return;
    if (isTeacherView && !isTeacher) {
      navigate('/', { replace: true });
    } else if (isTeacherView && !TEACHER_TABS.includes(param)) {
      navigate('/teacher/submissions', { replace: true });
    } else if (section === 'subject' && !SUBJECTS.some((s) => s.id === param)) {
      navigate('/', { replace: true });
    } else if (section === 'subject' && extra === 'complete' && !submittedResult) {
      navigate(`/subject/${param}`, { replace: true });
    } else if (section && !['subject', 'teacher'].includes(section)) {
      navigate('/', { replace: true });
    }
  }, [editingProfile, isTeacherView, isTeacher, section, param, extra, submittedResult, navigate]);

  // 교사는 처음 접속 시 교사용 화면으로 이동
  const initialRedirectDone = useRef(false);
  useEffect(() => {
    if (initialRedirectDone.current || editingProfile) return;
    initialRedirectDone.current = true;
    if (isTeacher && !section) navigate('/teacher/submissions', { replace: true });
  }, [isTeacher, section, editingProfile, navigate]);

  /* -------------------------------- 핸들러 -------------------------------- */
  const handleProfileSubmit = (name, nickname) => {
    data.saveProfile(name, nickname);
    setEditingProfile(false);
    setSubmittedResult(null);
    navigate(checkIsTeacher({ name, nickname }) ? '/teacher/submissions' : '/', { replace: true });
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

  const handleSubmit = async (subject, subjectHomeworks) => {
    if (submitting) return;
    setSubmitting(true);
    const { submission, ok } = await data.submitChecklist(
      subject,
      getActiveHomeworks(subjectHomeworks, today, myDoneIds)
    );
    setSubmitting(false);
    if (ok) triggerPraise();
    setSubmittedResult(submission);
    navigate(`/subject/${subject.id}/complete`);
  };

  const handleRetry = async (subId) => {
    const ok = await data.retrySubmission(subId);
    showToast(ok ? '제출 내용이 선생님께 전송되었습니다!' : '아직 전송하지 못했습니다. 인터넷 연결을 확인해 주세요.');
    if (ok && submittedResult?.id === subId) {
      setSubmittedResult((prev) => ({ ...prev, syncStatus: 'synced' }));
      triggerPraise();
    }
  };

  const handleCopySubmissionLink = async (submission) => {
    // eslint-disable-next-line no-unused-vars
    const { syncStatus, ...payload } = submission;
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

  const handleEnableNotifications = async () => {
    if (!notificationsSupported) return;
    const result = await Notification.requestPermission();
    setNotificationPermission(result);
    showToast(result === 'granted' ? '새 숙제 알림이 켜졌어요!' : '알림 권한이 허용되지 않았어요.');
  };

  /* -------------------------------- 렌더링 -------------------------------- */
  const activeSubject = section === 'subject' ? SUBJECTS.find((s) => s.id === param) : null;
  const subjectHomeworks = useMemo(
    () => (activeSubject ? state.homeworks.filter((h) => h.subject === activeSubject.id) : []),
    [activeSubject, state.homeworks]
  );

  if (editingProfile) {
    return (
      <>
        <FeedbackLayer
          praise={null}
          toast={feedback.toast}
          onDismissToast={feedback.dismissToast}
          confirmState={feedback.confirmState}
          onResolveConfirm={feedback.resolveConfirm}
        />
        <Onboarding
          initialName={state.profile.name}
          initialNickname={state.profile.nickname}
          canCancel={!!(state.profile.name && state.profile.nickname)}
          onSubmit={handleProfileSubmit}
          onCancel={() => setEditingProfile(false)}
        />
      </>
    );
  }

  let content = null;
  if (isTeacherView && isTeacher) {
    content = (
      <TeacherPanel
        tab={TEACHER_TABS.includes(param) ? param : 'submissions'}
        showComplete={extra === 'complete'}
        data={data}
        feedback={feedback}
        navigate={navigate}
        onCopyShareLink={handleCopyHomeworkLink}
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
        today={today}
        homeworks={subjectHomeworks}
        doneIds={myDoneIds}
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
        onSubmit={() => handleSubmit(activeSubject, subjectHomeworks)}
        onRetry={handleRetry}
        onCopyShareLink={handleCopySubmissionLink}
      />
    );
  } else {
    content = (
      <StudentDashboard
        profile={state.profile}
        today={today}
        homeworks={state.homeworks}
        doneIds={myDoneIds}
        todayChecklist={todayChecklist}
        submissions={mySubmissions}
        notificationPermission={data.cloud ? notificationPermission : 'unsupported'}
        onEnableNotifications={handleEnableNotifications}
        onOpenSubject={(id) => navigate(`/subject/${id}`)}
      />
    );
  }

  return (
    <div>
      <a href="#main-content" className="skip-link" onClick={(e) => {
        e.preventDefault();
        document.getElementById('main-content')?.focus();
      }}>
        본문으로 바로가기
      </a>
      <FeedbackLayer
        praise={feedback.praise}
        toast={feedback.toast}
        onDismissToast={feedback.dismissToast}
        confirmState={feedback.confirmState}
        onResolveConfirm={feedback.resolveConfirm}
      />
      <AppHeader
        profile={state.profile}
        isTeacher={isTeacher}
        isTeacherView={isTeacherView}
        cloud={data.cloud}
        syncing={data.syncing}
        online={online}
        onEditProfile={() => setEditingProfile(true)}
        onRefresh={data.refresh}
        onNavigate={navigate}
      />
      <main id="main-content" className="container" tabIndex={-1}>
        {content}
      </main>
    </div>
  );
}
