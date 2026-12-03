import { useState } from 'react';
import { CHECKLIST_TEMPLATES, SUBJECTS } from '../../data/checklists';

/** 과목별 체크리스트 편집기 (교사용) */
export default function ChecklistEditor({ checklistTemplates, customChecklists, onSave, onReset }) {
  const [subjectId, setSubjectId] = useState('korean');
  const [drafts, setDrafts] = useState({});
  const [newItemTexts, setNewItemTexts] = useState({});
  const [busy, setBusy] = useState(false);

  const groups = drafts[subjectId] || checklistTemplates[subjectId] || [];
  const isCustomized = !!customChecklists[subjectId];
  const isDirty = !!drafts[subjectId];

  const updateGroups = (next) => {
    setDrafts((prev) => ({ ...prev, [subjectId]: next }));
  };

  const handleItemChange = (groupIdx, itemIdx, value) => {
    const next = groups.map((g, gi) =>
      gi === groupIdx
        ? { ...g, items: g.items.map((it, ii) => (ii === itemIdx ? value : it)) }
        : g
    );
    updateGroups(next);
  };

  const handleDeleteItem = (groupIdx, itemIdx) => {
    const next = groups.map((g, gi) =>
      gi === groupIdx ? { ...g, items: g.items.filter((_, ii) => ii !== itemIdx) } : g
    );
    updateGroups(next);
  };

  const handleAddItem = (groupIdx) => {
    const key = `${subjectId}_${groupIdx}`;
    const text = (newItemTexts[key] || '').trim();
    if (!text) return;
    const next = groups.map((g, gi) =>
      gi === groupIdx ? { ...g, items: [...g.items, text] } : g
    );
    updateGroups(next);
    setNewItemTexts((prev) => ({ ...prev, [key]: '' }));
  };

  const handleSave = async () => {
    const cleaned = groups.map((g) => ({
      ...g,
      items: g.items.map((t) => t.trim()).filter(Boolean),
    }));
    setBusy(true);
    const ok = await onSave(subjectId, cleaned);
    setBusy(false);
    if (ok) {
      setDrafts((prev) => {
        const copy = { ...prev };
        delete copy[subjectId];
        return copy;
      });
    }
  };

  const handleReset = async () => {
    setBusy(true);
    const ok = await onReset(subjectId);
    setBusy(false);
    if (ok) {
      setDrafts((prev) => {
        const copy = { ...prev };
        delete copy[subjectId];
        return copy;
      });
    }
  };

  return (
    <div className="section-card">
      <div className="section-head">
        <h3>✅ 과목별 체크리스트 관리</h3>
        <div className="row-actions">
          {(isCustomized || isDirty) && (
            <button type="button" className="reset-btn" disabled={busy} onClick={handleReset}>
              기본값 복원
            </button>
          )}
          <button
            type="button"
            className="btn btn-primary btn-sm"
            disabled={!isDirty || busy}
            onClick={handleSave}
          >
            {busy ? '저장 중...' : '변경사항 저장'}
          </button>
        </div>
      </div>

      <div className="subject-pills" style={{ marginBottom: '16px' }}>
        {SUBJECTS.map((s) => (
          <button
            key={s.id}
            type="button"
            className={`subject-pill-btn ${subjectId === s.id ? 'active' : ''}`}
            onClick={() => setSubjectId(s.id)}
          >
            {s.icon} {s.name}
            {customChecklists[s.id] ? ' *' : ''}
          </button>
        ))}
      </div>

      {groups.map((group, gIdx) => {
        const addKey = `${subjectId}_${gIdx}`;
        const defaultCount = (CHECKLIST_TEMPLATES[subjectId]?.[gIdx]?.items || []).length;
        return (
          <div key={group.id} className="checklist-group">
            <div className="cl-header">
              <h4 className="cl-title">{group.title}</h4>
              <span className="cl-count">
                {group.items.length}개 항목 (기본 {defaultCount}개)
              </span>
            </div>

            <div className="editor-items">
              {group.items.map((text, iIdx) => (
                <div key={iIdx} className="editor-item-row">
                  <input
                    type="text"
                    className="input-control"
                    aria-label={`${group.title} 항목 ${iIdx + 1}`}
                    value={text}
                    onChange={(e) => handleItemChange(gIdx, iIdx, e.target.value)}
                  />
                  <button
                    type="button"
                    className="delete-btn"
                    onClick={() => handleDeleteItem(gIdx, iIdx)}
                  >
                    삭제
                  </button>
                </div>
              ))}
            </div>

            <div className="editor-add-row">
              <input
                type="text"
                className="input-control"
                placeholder="새 체크리스트 항목 입력..."
                value={newItemTexts[addKey] || ''}
                onChange={(e) =>
                  setNewItemTexts((prev) => ({ ...prev, [addKey]: e.target.value }))
                }
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddItem(gIdx);
                  }
                }}
              />
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => handleAddItem(gIdx)}
              >
                + 추가
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}
