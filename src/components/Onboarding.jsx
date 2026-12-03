import { useState } from 'react';
import { SCHOOL_NAME } from '../constants';

export default function Onboarding({ initialName, initialNickname, canCancel, onSubmit, onCancel }) {
  const [name, setName] = useState(initialName || '');
  const [nickname, setNickname] = useState(initialNickname || '');

  const handleSubmit = (e) => {
    e.preventDefault();
    const n = name.trim();
    const nn = nickname.trim();
    if (!n || !nn) return;
    onSubmit(n, nn);
  };

  return (
    <section className="onboarding-wrap">
      <div className="onboarding-card">
        <div className="school-badge">🏫 {SCHOOL_NAME} 전용</div>
        <h1>오늘의 과외 숙제 &amp; 체크리스트</h1>
        <p>
          학교는 {SCHOOL_NAME}로 고정되어 있습니다.
          <br />
          이름과 별명을 입력하고 오늘의 학습을 시작하세요.
        </p>
        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label htmlFor="school-input">학교 (고정)</label>
            <input
              id="school-input"
              className="input-control"
              type="text"
              value={SCHOOL_NAME}
              readOnly
            />
          </div>
          <div className="form-group">
            <label htmlFor="name-input">이름</label>
            <input
              id="name-input"
              className="input-control"
              type="text"
              placeholder="예: 한지우"
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoComplete="name"
              required
            />
          </div>
          <div className="form-group">
            <label htmlFor="nickname-input">별명</label>
            <input
              id="nickname-input"
              className="input-control"
              type="text"
              placeholder="예: 왕볼따구"
              value={nickname}
              onChange={(e) => setNickname(e.target.value)}
              autoComplete="nickname"
              required
            />
          </div>
          <button type="submit" className="btn btn-primary btn-block">
            학습 시작하기
          </button>
          {canCancel && (
            <button type="button" className="btn btn-ghost btn-block" onClick={onCancel}>
              취소
            </button>
          )}
        </form>
      </div>
    </section>
  );
}
