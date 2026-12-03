import { useEffect, useRef, useState } from 'react';
import { changeAccountPassword } from '../lib/auth';
import Avatar from './Avatar';
import AvatarCropModal from './AvatarCropModal';
import { CameraIcon } from './Icons';

export default function ProfileModal({ profile, onSave, onPasswordChanged, onClose }) {
  const [name, setName] = useState(profile.name || '');
  const [nickname, setNickname] = useState(profile.nickname || '');
  const [avatarFile, setAvatarFile] = useState(null);
  const [avatarPreview, setAvatarPreview] = useState(profile.avatarUrl || '');
  const [cropSourceFile, setCropSourceFile] = useState(null);
  const [removeAvatar, setRemoveAvatar] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const fileRef = useRef(null);

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [pwBusy, setPwBusy] = useState(false);
  const [pwError, setPwError] = useState('');

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape' && !cropSourceFile) onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose, cropSourceFile]);

  const handlePickAvatar = (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !file.type.startsWith('image/')) return;
    setCropSourceFile(file);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await onSave({ name, nickname, avatarFile, removeAvatar });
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
        <h3 id="profile-modal-title">내 프로필 수정</h3>
        <p>사진·이름·별명을 바꿔도 계정 ID가 유지되어 기존 학습 기록이 그대로 남습니다.</p>

        <form onSubmit={handleSubmit}>
          <div className="avatar-picker-block">
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              className="sr-only"
              onChange={handlePickAvatar}
            />
            <button
              type="button"
              className="avatar-picker-btn"
              onClick={() => fileRef.current?.click()}
            >
              <Avatar src={removeAvatar ? '' : avatarPreview} name={name || profile.name} size={68} />
              <span className="avatar-camera-badge" aria-hidden="true">
                <CameraIcon width={13} height={13} />
              </span>
            </button>
            <div className="avatar-picker-text">
              <strong>프로필 사진</strong>
              <div className="row-actions" style={{ marginTop: '6px' }}>
                <button
                  type="button"
                  className="reset-btn"
                  onClick={() => fileRef.current?.click()}
                >
                  사진첩에서 변경
                </button>
                {(avatarPreview || profile.avatarUrl) && !removeAvatar && (
                  <button
                    type="button"
                    className="reset-btn"
                    onClick={() => {
                      setAvatarFile(null);
                      setAvatarPreview('');
                      setRemoveAvatar(true);
                    }}
                  >
                    기본으로
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="modal-username">아이디</label>
            <input id="modal-username" className="input-control" value={profile.username || ''} readOnly />
          </div>
          <div className="form-row">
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
              {busy ? '저장 중...' : '프로필 저장'}
            </button>
          </div>
        </form>

        <hr className="modal-divider" />

        <h4 className="modal-subtitle">비밀번호 변경</h4>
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

      {cropSourceFile && (
        <AvatarCropModal
          file={cropSourceFile}
          onConfirm={(croppedFile, previewUrl) => {
            setAvatarFile(croppedFile);
            setAvatarPreview(previewUrl);
            setRemoveAvatar(false);
            setCropSourceFile(null);
          }}
          onCancel={() => setCropSourceFile(null)}
        />
      )}
    </div>
  );
}
