import { formatKoreanDate } from '../../lib/date';

export default function HomeworkItem({ hw, done, fallbackTag, variant, onToggle }) {
  return (
    <label className={`hw-item ${done ? 'done' : ''} ${variant ? `hw-item-${variant}` : ''}`}>
      <input
        type="checkbox"
        className="custom-check"
        checked={done}
        onChange={() => onToggle(hw.id)}
      />
      <div className="hw-body">
        <div className="hw-meta-row">
          <span className="hw-tag">{hw.category || fallbackTag}</span>
          <span className="hw-date-tag">{formatKoreanDate(hw.date)}</span>
          {variant === 'overdue' && <span className="hw-flag overdue">밀린 숙제</span>}
          {variant === 'upcoming' && <span className="hw-flag upcoming">예정</span>}
        </div>
        <div className="hw-title">{hw.title}</div>
        {hw.description && <div className="hw-desc">{hw.description}</div>}
      </div>
    </label>
  );
}
