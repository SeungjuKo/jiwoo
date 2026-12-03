import { useEffect, useState } from 'react';
import { readTimerSeconds, writeTimerSeconds } from '../../lib/timer';
import { ClockIcon } from '../Icons';

function formatHMS(totalSeconds) {
  const s = Math.max(0, Math.floor(totalSeconds));
  const hh = String(Math.floor(s / 3600)).padStart(2, '0');
  const mm = String(Math.floor((s % 3600) / 60)).padStart(2, '0');
  const ss = String(s % 60).padStart(2, '0');
  return `${hh}:${mm}:${ss}`;
}

/** 과목별 스톱워치 공부 타이머 */
export default function StudyTimer({ studentId, subjectId, today, onChangeSeconds }) {
  const [seconds, setSeconds] = useState(() => readTimerSeconds(studentId, subjectId, today));
  const [running, setRunning] = useState(false);

  useEffect(() => {
    onChangeSeconds?.(seconds);
    writeTimerSeconds(studentId, subjectId, today, seconds);
  }, [seconds, studentId, subjectId, today, onChangeSeconds]);

  useEffect(() => {
    if (!running) return undefined;
    const id = setInterval(() => {
      setSeconds((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(id);
  }, [running]);

  return (
    <div className="section-card timer-card">
      <div className="section-head" style={{ marginBottom: '10px' }}>
        <h3>
          <ClockIcon width={16} height={16} /> 공부 타이머
        </h3>
        <span className={`cl-count ${running ? 'complete' : ''}`}>
          {running ? '측정 중' : '대기'}
        </span>
      </div>
      <div className="timer-row">
        <div className="timer-display" aria-live="off">
          {formatHMS(seconds)}
        </div>
        <div className="row-actions">
          <button
            type="button"
            className={`btn btn-sm ${running ? 'btn-secondary' : 'btn-primary'}`}
            onClick={() => setRunning((r) => !r)}
          >
            {running ? '⏸ 일시정지' : seconds > 0 ? '▶ 계속' : '▶ 시작'}
          </button>
          <button
            type="button"
            className="reset-btn"
            disabled={seconds === 0}
            onClick={() => {
              setRunning(false);
              setSeconds(0);
            }}
          >
            초기화
          </button>
        </div>
      </div>
      <p className="timer-hint">
        타이머로 잰 시간은 오늘의 체크리스트를 제출할 때 공부 시간으로 자동 기록됩니다.
      </p>
    </div>
  );
}
