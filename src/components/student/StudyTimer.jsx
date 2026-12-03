import { useEffect, useState } from 'react';
import {
  computeElapsedSeconds,
  readTimerState,
  writeTimerState,
} from '../../lib/timer';
import { ClockIcon } from '../Icons';

function formatHMS(totalSeconds) {
  const s = Math.max(0, Math.floor(totalSeconds));
  const hh = String(Math.floor(s / 3600)).padStart(2, '0');
  const mm = String(Math.floor((s % 3600) / 60)).padStart(2, '0');
  const ss = String(s % 60).padStart(2, '0');
  return `${hh}:${mm}:${ss}`;
}

/** 과목별 정확한 스톱워치 공부 타이머 (화면 꺼짐/백그라운드에서도 오차 없음) */
export default function StudyTimer({ studentId, subjectId, today, onChangeSeconds }) {
  const [timerState, setTimerState] = useState(() => readTimerState(studentId, subjectId, today));
  const [nowMs, setNowMs] = useState(() => Date.now());

  const running = typeof timerState.startedAt === 'number';
  const seconds = computeElapsedSeconds(timerState, nowMs);

  useEffect(() => {
    writeTimerState(studentId, subjectId, today, timerState);
  }, [timerState, studentId, subjectId, today]);

  useEffect(() => {
    onChangeSeconds?.(seconds);
  }, [seconds, onChangeSeconds]);

  useEffect(() => {
    if (!running) return undefined;
    const tick = () => setNowMs(Date.now());
    const id = setInterval(tick, 1000);
    document.addEventListener('visibilitychange', tick);
    window.addEventListener('focus', tick);
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', tick);
      window.removeEventListener('focus', tick);
    };
  }, [running]);

  const handleToggle = () => {
    const now = Date.now();
    setNowMs(now);
    if (running) {
      setTimerState({
        accumulated: computeElapsedSeconds(timerState, now),
        startedAt: null,
      });
    } else {
      setTimerState({
        accumulated: timerState.accumulated,
        startedAt: now,
      });
    }
  };

  const handleReset = () => {
    setNowMs(Date.now());
    setTimerState({ accumulated: 0, startedAt: null });
  };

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
            onClick={handleToggle}
          >
            {running ? '일시정지' : seconds > 0 ? '계속하기' : '시작'}
          </button>
          <button
            type="button"
            className="reset-btn"
            disabled={seconds === 0 && !running}
            onClick={handleReset}
          >
            초기화
          </button>
        </div>
      </div>
      <p className="timer-hint">
        화면을 꺼두어도 정확하게 측정되며, 제출 시 공부 시간으로 자동 기록됩니다.
      </p>
    </div>
  );
}
