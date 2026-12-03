import { useState } from 'react';
import { SUBJECTS } from '../../data/checklists';
import { getTodayISO } from '../../lib/date';

export default function HomeworkSendForm({
  editingHw,
  checklistTemplates,
  homeworkTemplates = [],
  students,
  cloud,
  onSubmit,
  onCancelEdit,
  onSendDefaultSet,
  onSaveTemplate,
  onDeleteTemplate,
  onSendTemplate,
  onCopyShareLink,
}) {
  const firstCategory = (subjectId) => (checklistTemplates[subjectId] || [])[0]?.title || '';

  const [subject, setSubject] = useState(editingHw?.subject || 'math');
  const [date, setDate] = useState(editingHw?.date || getTodayISO());
  const [category, setCategory] = useState(editingHw?.category ?? firstCategory('math'));
  const [targetStudentId, setTargetStudentId] = useState(editingHw?.targetStudentId || '');
  const [title, setTitle] = useState(editingHw?.title || '');
  const [description, setDescription] = useState(editingHw?.description || '');
  const [busy, setBusy] = useState(false);

  const categories = checklistTemplates[subject] || [];
  const categoryOptions =
    category && !categories.some((g) => g.title === category)
      ? [{ id: '__current', title: category }, ...categories]
      : categories;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!title.trim() || busy) return;
    setBusy(true);
    const ok = await onSubmit({
      subject,
      date: date || getTodayISO(),
      category,
      targetStudentId,
      title: title.trim(),
      description: description.trim(),
    });
    setBusy(false);
    if (ok && !editingHw) {
      setTitle('');
      setDescription('');
    }
  };

  return (
    <div className="section-card">
      <div className="section-head">
        <h3>{editingHw ? '✏️ 숙제 수정하기' : '📤 오늘의 숙제 전송하기'}</h3>
        {editingHw && (
          <button type="button" className="reset-btn" onClick={onCancelEdit}>
            수정 취소
          </button>
        )}
      </div>
      <form onSubmit={handleSubmit}>
        <fieldset className="form-group plain-fieldset">
          <legend>과목 영역 선택</legend>
          <div className="subject-pills">
            {SUBJECTS.map((subj) => (
              <button
                key={subj.id}
                type="button"
                aria-pressed={subject === subj.id}
                className={`subject-pill-btn ${subject === subj.id ? 'active' : ''}`}
                onClick={() => {
                  setSubject(subj.id);
                  setCategory(firstCategory(subj.id));
                }}
              >
                <span aria-hidden="true">{subj.icon}</span> {subj.name}
              </button>
            ))}
          </div>
        </fieldset>

        <div className="form-group">
          <label htmlFor="hw-target">대상 학생</label>
          <select
            id="hw-target"
            className="input-control"
            value={targetStudentId}
            onChange={(e) => setTargetStudentId(e.target.value)}
          >
            <option value="">전체 학생 공통</option>
            {students.map((st) => (
              <option key={st.id} value={st.id}>
                {st.name} ({st.nickname})
              </option>
            ))}
          </select>
        </div>

        <div className="form-row">
          <div className="form-group">
            <label htmlFor="hw-date">숙제 날짜</label>
            <input
              id="hw-date"
              type="date"
              className="input-control"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              required
            />
          </div>
          <div className="form-group">
            <label htmlFor="hw-cat">체크리스트 유형 (태그)</label>
            <select
              id="hw-cat"
              className="input-control"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              {categoryOptions.map((g) => (
                <option key={g.id} value={g.title}>
                  {g.title}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div className="form-group">
          <label htmlFor="hw-title">숙제 제목</label>
          <input
            id="hw-title"
            type="text"
            className="input-control"
            placeholder="예: 첫 문제풀이"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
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
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </div>
        <div className="form-submit-row">
          <button type="submit" className="btn btn-primary btn-block" disabled={busy}>
            {busy ? '저장 중...' : editingHw ? '수정 내용 저장하기' : '학생에게 숙제 전송하기'}
          </button>
          {!editingHw && (
            <button
              type="button"
              className="btn btn-secondary btn-full"
              style={{ marginTop: '8px' }}
              disabled={!title.trim()}
              onClick={() =>
                onSaveTemplate?.({
                  subject,
                  category,
                  title: title.trim(),
                  description: description.trim(),
                })
              }
            >
              ⭐ 자주 쓰는 템플릿으로 저장
            </button>
          )}
        </div>
      </form>

      {!editingHw && (
        <div className="quick-box">
          <strong>⚡ 빠른 전송</strong>
          <p>수학 3단계 기본 숙제(개념복습 · 첫 문제풀이 · 수업 문제 복습)를 위 날짜/대상으로 한 번에 보냅니다.</p>
          <button
            type="button"
            className="btn btn-secondary btn-full"
            onClick={() => onSendDefaultSet(date || getTodayISO(), targetStudentId)}
          >
            📦 수학 기본 3단계 숙제 보내기
          </button>

          {homeworkTemplates.length > 0 && (
            <div className="template-list">
              <div className="template-heading">저장된 자주 쓰는 템플릿</div>
              {homeworkTemplates.map((tpl) => {
                const subj = SUBJECTS.find((s) => s.id === tpl.subject) || SUBJECTS[0];
                return (
                  <div key={tpl.id} className="template-row">
                    <button
                      type="button"
                      className="template-send-btn"
                      onClick={() =>
                        onSendTemplate?.(tpl, date || getTodayISO(), targetStudentId)
                      }
                    >
                      <span className="hw-tag">{subj.name}</span>
                      <span className="template-title">{tpl.title}</span>
                    </button>
                    <button
                      type="button"
                      className="delete-btn"
                      aria-label={`${tpl.title} 템플릿 삭제`}
                      onClick={() => onDeleteTemplate?.(tpl.id)}
                    >
                      삭제
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {!cloud && (
        <div className="share-box">
          <strong>💡 다른 기기(학생 폰/태블릿)로 전송하기</strong>
          <p>Supabase 연결 전에도 링크를 복사해 학생에게 보낼 수 있습니다.</p>
          <button type="button" className="btn btn-secondary btn-full" onClick={onCopyShareLink}>
            공유 링크 복사하기
          </button>
        </div>
      )}
    </div>
  );
}
