import { checklistItemKey, countGroupChecked } from '../../lib/checklist';
import HighlightedText from '../HighlightedText';

export default function ChecklistGroup({ group, dayChecklist, onToggle, onReset }) {
  const total = group.items.length;
  const checkedCount = countGroupChecked(group, dayChecklist);
  const pct = total ? Math.round((checkedCount / total) * 100) : 0;
  const isComplete = total > 0 && checkedCount === total;

  return (
    <div className="checklist-group">
      <div className="cl-header">
        <h4 className="cl-title">{group.title}</h4>
        <div className="cl-actions">
          <span className={`cl-count ${isComplete ? 'complete' : ''}`}>
            {checkedCount} / {total} ({pct}%)
          </span>
          <button
            type="button"
            className="reset-btn"
            onClick={() => onReset(group)}
            disabled={checkedCount === 0}
          >
            초기화
          </button>
        </div>
      </div>
      <div
        className="progress-track"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pct}
        aria-label={`${group.title} 진행률`}
      >
        <div className={`progress-fill ${isComplete ? 'complete' : ''}`} style={{ width: `${pct}%` }} />
      </div>
      <div className="cl-items">
        {group.items.map((text, idx) => {
          const key = checklistItemKey(group.id, idx);
          const isChecked = !!dayChecklist[key];
          return (
            <label key={key} className={`cl-item ${isChecked ? 'checked' : ''}`}>
              <input
                type="checkbox"
                className="custom-check"
                checked={isChecked}
                onChange={() => onToggle(key)}
              />
              <span className="cl-text">
                <HighlightedText text={text} />
              </span>
            </label>
          );
        })}
      </div>
    </div>
  );
}
