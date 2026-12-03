import { useState } from 'react';
import { SUBJECTS, createDefaultHomeworks } from '../../data/checklists';
import { formatKoreanDate } from '../../lib/date';
import { createId } from '../../lib/id';
import ProblemTracker from '../student/ProblemTracker';
import WeeklyReport from '../student/WeeklyReport';
import ChecklistEditor from './ChecklistEditor';
import HomeworkSendForm from './HomeworkSendForm';
import LessonLogPanel from './LessonLogPanel';
import LessonScheduleForm from './LessonScheduleForm';
import SentHomeworkList from './SentHomeworkList';
import StudentOverview from './StudentOverview';
import SubmissionList from './SubmissionList';

const EMPTY_FILTERS = { student: '', subject: '', date: '', unreadOnly: false };

export default function TeacherPanel({
  profile,
  tab,
  showComplete,
  data,
  feedback,
  navigate,
  onCopyShareLink,
  onCopyText,
  onOpenPhoto,
}) {
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [editingHw, setEditingHw] = useState(null);
  const [sentResult, setSentResult] = useState(null);
  const [reportStudent, setReportStudent] = useState(null);

  const { state, cloud, today, checklistTemplates } = data;
  const { confirm, showToast } = feedback;

  const unreadCount = state.submissions.filter((s) => !s.readAt).length;
  const unresolvedProblems = state.problems.filter((p) => !p.resolved).length;

  const handleSubmitHomework = async (values) => {
    if (editingHw) {
      const ok = await data.updateHomework({ ...editingHw, ...values });
      if (ok) {
        setEditingHw(null);
        showToast('숙제가 수정되었습니다.');
      }
      return ok;
    }
    const newHw = { id: createId('hw'), ...values };
    const ok = await data.sendHomeworks([newHw]);
    if (ok) {
      const subj = SUBJECTS.find((s) => s.id === newHw.subject);
      setSentResult({
        subjectName: subj ? subj.name : newHw.subject,
        title: newHw.title,
        date: newHw.date,
      });
      navigate('/teacher/send/complete');
    }
    return ok;
  };

  const handleSendDefaultSet = async (date, targetStudentId) => {
    const confirmed = await confirm({
      title: '수학 기본 3단계 숙제를 보낼까요?',
      message: `${formatKoreanDate(date)} 날짜로 개념복습 · 첫 문제풀이 · 수업 문제 복습 3개가 전송됩니다.`,
      confirmText: '보내기',
    });
    if (!confirmed) return;
    const list = createDefaultHomeworks(date).map((h) => ({
      ...h,
      id: targetStudentId ? `${h.id}_${targetStudentId.slice(0, 8)}` : h.id,
      targetStudentId: targetStudentId || '',
    }));
    const ok = await data.sendHomeworks(list);
    if (ok) {
      setSentResult({ subjectName: '수학영역', title: '기본 3단계 숙제 세트', date });
      navigate('/teacher/send/complete');
    }
  };

  const handleDeleteHomework = async (hw) => {
    const confirmed = await confirm({
      title: '숙제를 삭제할까요?',
      message: `'${hw.title}' (${formatKoreanDate(hw.date)}) 숙제와 학생들의 완료 기록이 함께 삭제됩니다.`,
      confirmText: '삭제',
      danger: true,
    });
    if (!confirmed) return;
    if (await data.deleteHomework(hw.id)) {
      if (editingHw?.id === hw.id) setEditingHw(null);
      showToast('숙제가 삭제되었습니다.');
    }
  };

  const handleDeleteSubmission = async (sub) => {
    const confirmed = await confirm({
      title: '제출 내역을 삭제할까요?',
      message: `${sub.studentName} 학생의 ${sub.subjectName} 제출 내역이 영구적으로 삭제됩니다.`,
      confirmText: '삭제',
      danger: true,
    });
    if (!confirmed) return;
    if (await data.deleteSubmission(sub.id)) showToast('제출 내역이 삭제되었습니다.');
  };

  const handleDeleteProblem = async (p) => {
    const confirmed = await confirm({
      title: '문제 기록을 삭제할까요?',
      message: `'${p.location}' 기록을 삭제합니다.`,
      confirmText: '삭제',
      danger: true,
    });
    if (!confirmed) return;
    if (await data.deleteProblem(p.id)) showToast('문제 기록이 삭제되었습니다.');
  };

  const handleReply = async (subId, text) => {
    if (await data.replyToSubmission(subId, text)) {
      showToast(text.trim() ? '답변이 저장되었습니다.' : '답변이 삭제되었습니다.');
    }
  };

  const handleSaveTemplate = async (tpl) => {
    const next = [{ id: createId('tpl'), ...tpl }, ...state.homeworkTemplates];
    if (await data.saveHomeworkTemplates(next)) {
      showToast(`'${tpl.title}' 템플릿이 저장되었습니다.`);
    }
  };

  const handleDeleteTemplate = async (tplId) => {
    const next = state.homeworkTemplates.filter((t) => t.id !== tplId);
    if (await data.saveHomeworkTemplates(next)) {
      showToast('템플릿이 삭제되었습니다.');
    }
  };

  const handleSendTemplate = async (tpl, date, targetStudentId) => {
    const newHw = {
      id: createId('hw'),
      subject: tpl.subject,
      date,
      category: tpl.category,
      targetStudentId: targetStudentId || '',
      title: tpl.title,
      description: tpl.description,
    };
    if (await data.sendHomeworks([newHw])) {
      const subj = SUBJECTS.find((s) => s.id === tpl.subject);
      setSentResult({
        subjectName: subj ? subj.name : tpl.subject,
        title: tpl.title,
        date,
      });
      navigate('/teacher/send/complete');
    }
  };

  const handleDeleteLessonLog = async (log) => {
    const ok = await confirm({
      title: '수업 일지를 삭제할까요?',
      message: `${formatKoreanDate(log.date)} '${log.progressText}' 기록이 삭제됩니다.`,
      confirmText: '삭제',
      danger: true,
    });
    if (!ok) return;
    if (await data.deleteLessonLog(log.id)) showToast('수업 일지가 삭제되었습니다.');
  };

  const tabs = [
    { id: 'submissions', label: `📥 제출 내역 (${state.submissions.length})`, badge: unreadCount },
    { id: 'problems', label: '⭐ 별표·세모', badge: unresolvedProblems },
    { id: 'lessons', label: '📖 수업 일지' },
    { id: 'students', label: '👥 학생별 현황' },
    { id: 'send', label: '📤 숙제 전송' },
    { id: 'settings', label: '⚙️ 체크리스트·일정' },
  ];

  // 특정 학생 주간 리포트 보기 모드
  if (reportStudent) {
    const studentHws = state.homeworks.filter(
      (h) => !h.targetStudentId || h.targetStudentId === reportStudent.key
    );
    const studentSubs = state.submissions.filter(
      (s) => (s.studentId || `${s.studentName}::${s.studentNickname}`) === reportStudent.key
    );
    const studentProbs = state.problems.filter((p) => p.studentId === reportStudent.key);
    const studentLessons = state.lessonLogs.filter(
      (l) => !l.studentId || l.studentId === reportStudent.key
    );

    return (
      <WeeklyReport
        studentName={reportStudent.name}
        studentNickname={reportStudent.nickname}
        today={today}
        homeworks={studentHws}
        doneIds={reportStudent.doneIds}
        submissions={studentSubs}
        problems={studentProbs}
        lessonLogs={studentLessons}
        onBack={() => setReportStudent(null)}
        onCopySummary={onCopyText}
      />
    );
  }

  return (
    <section>
      <div className="hero-banner hero-teacher">
        <div>
          <h2>👩‍🏫 {profile.name} 선생님 전용 관리 페이지</h2>
          <div className="hero-date">제출 내역 확인 · 숙제 전송 · 체크리스트 및 수업 일정 관리</div>
        </div>
        <nav className="mode-switch tab-switch" aria-label="교사 메뉴">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              className={`mode-btn ${tab === t.id ? 'active' : ''}`}
              aria-current={tab === t.id ? 'page' : undefined}
              onClick={() => navigate(`/teacher/${t.id}`)}
            >
              {t.label}
              {t.badge > 0 && <span className="tab-badge">{t.badge}</span>}
            </button>
          ))}
        </nav>
      </div>

      {tab === 'submissions' && (
        <SubmissionList
          submissions={state.submissions}
          filters={filters}
          onFiltersChange={setFilters}
          cloud={cloud}
          onRefresh={data.refresh}
          onMarkRead={data.markSubmissionRead}
          onReply={handleReply}
          onDelete={handleDeleteSubmission}
          onOpenPhoto={onOpenPhoto}
        />
      )}

      {tab === 'problems' && (
        <ProblemTracker
          problems={state.problems}
          isTeacherView
          onToggleResolved={data.toggleProblemResolved}
          onDelete={handleDeleteProblem}
          onOpenPhoto={onOpenPhoto}
        />
      )}

      {tab === 'lessons' && (
        <LessonLogPanel
          students={state.students}
          lessonLogs={state.lessonLogs}
          onAdd={async (values) => {
            const ok = await data.addLessonLog(values);
            if (ok) showToast('수업 일지가 저장되었습니다.');
            return ok;
          }}
          onDelete={handleDeleteLessonLog}
        />
      )}

      {tab === 'students' && (
        <StudentOverview
          teacherId={profile.id}
          students={state.students}
          submissions={state.submissions}
          progress={state.progress}
          homeworks={state.homeworks}
          today={today}
          onSelectStudent={(key) => {
            setFilters({ ...EMPTY_FILTERS, student: key });
            navigate('/teacher/submissions');
          }}
          onOpenReport={(row) => setReportStudent(row)}
        />
      )}

      {tab === 'send' && showComplete && sentResult && (
        <section className="complete-wrap">
          <div className="complete-card">
            <div className="complete-icon" aria-hidden="true">
              ✅
            </div>
            <h2>전송이 완료되었습니다!</h2>
            <p>
              <strong>{sentResult.subjectName}</strong> 숙제({sentResult.title})가{' '}
              {formatKoreanDate(sentResult.date)} 날짜로 학생에게 전송되었습니다.
            </p>
            <div className="complete-actions">
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => navigate('/teacher/send', { replace: true })}
              >
                추가 숙제 전송하기
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => navigate('/teacher/submissions')}
              >
                제출 내역 확인하기
              </button>
            </div>
          </div>
        </section>
      )}

      {tab === 'send' && !(showComplete && sentResult) && (
        <div className="teacher-grid">
          <HomeworkSendForm
            key={editingHw?.id || 'new'}
            editingHw={editingHw}
            checklistTemplates={checklistTemplates}
            homeworkTemplates={state.homeworkTemplates}
            students={state.students}
            cloud={cloud}
            onSubmit={handleSubmitHomework}
            onCancelEdit={() => setEditingHw(null)}
            onSendDefaultSet={handleSendDefaultSet}
            onSaveTemplate={handleSaveTemplate}
            onDeleteTemplate={handleDeleteTemplate}
            onSendTemplate={handleSendTemplate}
            onCopyShareLink={onCopyShareLink}
          />
          <SentHomeworkList
            homeworks={state.homeworks}
            progress={state.progress}
            students={state.students}
            today={today}
            editingId={editingHw?.id}
            onEdit={(hw) => {
              setEditingHw(hw);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onDelete={handleDeleteHomework}
          />
        </div>
      )}

      {tab === 'settings' && (
        <div className="settings-stack">
          <LessonScheduleForm
            nextLessons={state.nextLessons}
            students={state.students}
            onSave={async (lesson, targetStudentId) => {
              if (await data.saveNextLesson(lesson, targetStudentId)) {
                showToast(
                  lesson.date ? '다음 수업 일정이 저장되었습니다.' : '수업 일정이 비워졌습니다.'
                );
                return true;
              }
              return false;
            }}
          />
          <ChecklistEditor
            checklistTemplates={checklistTemplates}
            customChecklists={state.customChecklists}
            onSave={async (subjectId, groups) => {
              if (await data.saveCustomChecklist(subjectId, groups)) {
                showToast('체크리스트가 저장되었습니다.');
                return true;
              }
              return false;
            }}
            onReset={async (subjectId) => {
              const ok = await confirm({
                title: '기본 체크리스트로 복원할까요?',
                message: '수정한 항목들이 초기 기본값으로 되돌아갑니다.',
                confirmText: '복원',
                danger: true,
              });
              if (!ok) return false;
              if (await data.resetCustomChecklist(subjectId)) {
                showToast('기본 체크리스트로 복원되었습니다.');
                return true;
              }
              return false;
            }}
          />
        </div>
      )}
    </section>
  );
}
