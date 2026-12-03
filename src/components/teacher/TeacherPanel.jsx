import { useState } from 'react';
import { TEACHER_NAME } from '../../constants';
import { SUBJECTS, createDefaultHomeworks } from '../../data/checklists';
import { formatKoreanDate } from '../../lib/date';
import { createId } from '../../lib/id';
import HomeworkSendForm from './HomeworkSendForm';
import SentHomeworkList from './SentHomeworkList';
import StudentOverview from './StudentOverview';
import SubmissionList from './SubmissionList';

const EMPTY_FILTERS = { student: '', subject: '', date: '', unreadOnly: false };

export default function TeacherPanel({ tab, showComplete, data, feedback, navigate, onCopyShareLink }) {
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [editingHw, setEditingHw] = useState(null);
  const [sentResult, setSentResult] = useState(null);
  const { state, cloud, today } = data;
  const { confirm, showToast } = feedback;

  const unreadCount = state.submissions.filter((s) => !s.readAt).length;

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

  const handleSendDefaultSet = async (date) => {
    const confirmed = await confirm({
      title: '수학 기본 3단계 숙제를 보낼까요?',
      message: `${formatKoreanDate(date)} 날짜로 개념복습 · 첫 문제풀이 · 수업 문제 복습 3개가 전송됩니다. 이미 보낸 날짜라면 내용이 기본값으로 덮어써집니다.`,
      confirmText: '보내기',
    });
    if (!confirmed) return;
    const ok = await data.sendHomeworks(createDefaultHomeworks(date));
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

  const handleReply = async (subId, text) => {
    if (await data.replyToSubmission(subId, text)) {
      showToast(text.trim() ? '답변이 저장되었습니다.' : '답변이 삭제되었습니다.');
    }
  };

  const tabs = [
    { id: 'submissions', label: `📥 제출 내역 확인 (${state.submissions.length})`, badge: unreadCount },
    { id: 'students', label: '👥 학생별 현황' },
    { id: 'send', label: '📤 숙제 전송 및 관리' },
  ];

  return (
    <section>
      <div className="hero-banner hero-teacher">
        <div>
          <h2>👩‍🏫 {TEACHER_NAME} 선생님 전용 관리 페이지</h2>
          <div className="hero-date">학생이 제출한 체크리스트 확인 및 오늘의 숙제 전송</div>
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
        />
      )}

      {tab === 'students' && (
        <StudentOverview
          submissions={state.submissions}
          progress={state.progress}
          homeworks={state.homeworks}
          today={today}
          onSelectStudent={(key) => {
            setFilters({ ...EMPTY_FILTERS, student: key });
            navigate('/teacher/submissions');
          }}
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
            cloud={cloud}
            onSubmit={handleSubmitHomework}
            onCancelEdit={() => setEditingHw(null)}
            onSendDefaultSet={handleSendDefaultSet}
            onCopyShareLink={onCopyShareLink}
          />
          <SentHomeworkList
            homeworks={state.homeworks}
            progress={state.progress}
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
    </section>
  );
}
