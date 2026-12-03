import { useEffect, useState } from 'react';
import { SCHOOL_NAME } from '../constants';

export default function ProfileModal({ profile, onSave, onClose }) {
  const [name, setName] = useState(profile.name || '');
  const [nickname, setNickname] = useState(profile.nickname || '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await onSave({ name, nickname });
      onClose();
    } catch (err) {
      setError(err?.message || '저장에 실패했습니다.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="profile-modal-title"
        onClick={(e) => e.stopPropagation()}
      >
        <h3 id="profile-modal-title">내 정보 수정</h3>
        <p>이름이나 별명을 바꿔도 계정 ID가 유지되어 기존 학습 기록이 그대로 남습니다.</p>
        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label htmlFor="modal-school">학교 (고정)</label>
            <input id="modal-school" className="input-control" value={SCHOOL_NAME} readOnly />
          </div>
          <div className="form-group">
            <label htmlFor="modal-username">아이디</label>
            <input id="modal-username" className="input-control" value={profile.username || ''} readOnly />
          </div>
          <div className="form-group">
            <label htmlFor="modal-name">이름</label>
            <input
              id="modal-name"
              className="input-control"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </div>
          <div className="form-group">
            <label htmlFor="modal-nickname">별명</label>
            <input
              id="modal-nickname"
              className="input-control"
              value={nickname}
              onChange={(e) => setNickname(e.target.value)}
              required
            />
          </div>
          {error && (
            <div className="auth-error" role="alert">
              {error}
            </div>
          )}
          <div className="modal-actions">
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              취소
            </button>
            <button type="submit" className="btn btn-primary" disabled={busy}>
              {busy ? '저장 중...' : '저장'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
