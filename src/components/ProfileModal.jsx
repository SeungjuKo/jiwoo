import { useEffect, useState } from 'react';
import { changeAccountPassword } from '../lib/auth';

export default function ProfileModal({ profile, onSave, onPasswordChanged, onClose }) {
  const [name, setName] = useState(profile.name || '');
  const [nickname, setNickname] = useState(profile.nickname || '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [pwBusy, setPwBusy] = useState(false);
  const [pwError, setPwError] = useState('');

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

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    if (pwBusy) return;
    setPwError('');
    if (newPassword !== confirmPassword) {
      setPwError('새 비밀번호가 서로 일치하지 않습니다.');
      return;
    }
    setPwBusy(true);
    try {
      await changeAccountPassword(profile, newPassword);
      setNewPassword('');
      setConfirmPassword('');
      onPasswordChanged?.();
    } catch (err) {
      setPwError(err?.message || '비밀번호를 변경하지 못했습니다.');
    } finally {
      setPwBusy(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-card modal-scroll"
        role="dialog"
        aria-modal="true"
        aria-labelledby="profile-modal-title"
        onClick={(e) => e.stopPropagation()}
      >
        <h3 id="profile-modal-title">내 정보 수정</h3>
        <p>이름이나 별명을 바꿔도 계정 ID가 유지되어 기존 학습 기록이 그대로 남습니다.</p>
        <form onSubmit={handleSubmit}>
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
              닫기
            </button>
            <button type="submit" className="btn btn-primary" disabled={busy}>
              {busy ? '저장 중...' : '정보 저장'}
            </button>
          </div>
        </form>

        <hr className="modal-divider" />

        <h4 className="modal-subtitle">🔑 비밀번호 변경</h4>
        <form onSubmit={handlePasswordSubmit}>
          <div className="form-group">
            <label htmlFor="modal-new-pw">새 비밀번호 (6자 이상)</label>
            <input
              id="modal-new-pw"
              type="password"
              className="input-control"
              placeholder="새 비밀번호 입력"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              autoComplete="new-password"
              required
            />
          </div>
          <div className="form-group">
            <label htmlFor="modal-confirm-pw">새 비밀번호 확인</label>
            <input
              id="modal-confirm-pw"
              type="password"
              className="input-control"
              placeholder="새 비밀번호 다시 입력"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              autoComplete="new-password"
              required
            />
          </div>
          {pwError && (
            <div className="auth-error" role="alert">
              {pwError}
            </div>
          )}
          <button type="submit" className="btn btn-secondary btn-full" disabled={pwBusy}>
            {pwBusy ? '변경 중...' : '비밀번호 변경하기'}
          </button>
        </form>
      </div>
    </div>
  );
}
