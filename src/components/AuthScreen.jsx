import { useRef, useState } from 'react';
import { signInWithId, signUpWithId } from '../lib/auth';
import Avatar from './Avatar';
import AvatarCropModal from './AvatarCropModal';
import { CameraIcon } from './Icons';

export default function AuthScreen({ cloud, onAuthenticated }) {
  const [tab, setTab] = useState('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [nickname, setNickname] = useState('');
  const [avatarFile, setAvatarFile] = useState(null);
  const [avatarPreview, setAvatarPreview] = useState('');
  const [cropSourceFile, setCropSourceFile] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const fileRef = useRef(null);

  const handlePickAvatar = (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !file.type.startsWith('image/')) return;
    setCropSourceFile(file);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (busy) return;
    setError('');
    setBusy(true);
    try {
      const profile =
        tab === 'login'
          ? await signInWithId({ username, password })
          : await signUpWithId({ username, password, name, nickname, avatarFile });
      onAuthenticated(profile, tab === 'signup');
    } catch (err) {
      setError(err?.message || '인증 중 오류가 발생했습니다.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="onboarding-wrap">
      <div className="onboarding-card">
        <div className="brand-kicker">STUDY PLANNER</div>
        <h1>오늘의 과외 숙제 &amp; 체크리스트</h1>
        <p>이메일 없이 간단한 아이디와 비밀번호로 시작하세요.</p>

        <div className="auth-tabs" role="tablist" aria-label="로그인 또는 회원가입">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'login'}
            className={`auth-tab ${tab === 'login' ? 'active' : ''}`}
            onClick={() => {
              setTab('login');
              setError('');
            }}
          >
            로그인
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'signup'}
            className={`auth-tab ${tab === 'signup' ? 'active' : ''}`}
            onClick={() => {
              setTab('signup');
              setError('');
            }}
          >
            처음 시작하기
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          {tab === 'signup' && (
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
                <Avatar src={avatarPreview} name={name || nickname || '나'} size={76} />
                <span className="avatar-camera-badge" aria-hidden="true">
                  <CameraIcon width={14} height={14} />
                </span>
              </button>
              <div className="avatar-picker-text">
                <strong>프로필 사진 선택 (선택)</strong>
                <span>사진첩에서 고르면 왼쪽 위 프로필에 예쁘게 표시돼요</span>
                <div className="row-actions" style={{ marginTop: '6px' }}>
                  <button
                    type="button"
                    className="reset-btn"
                    onClick={() => fileRef.current?.click()}
                  >
                    사진첩 열기
                  </button>
                  {avatarFile && (
                    <button
                      type="button"
                      className="reset-btn"
                      onClick={() => {
                        setAvatarFile(null);
                        setAvatarPreview('');
                      }}
                    >
                      지우기
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

          <div className="form-group">
            <label htmlFor="auth-username">아이디</label>
            <input
              id="auth-username"
              className="input-control"
              type="text"
              placeholder="영문·숫자 3~20자 (예: jiwoo)"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              autoComplete="username"
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="auth-password">비밀번호</label>
            <input
              id="auth-password"
              className="input-control"
              type="password"
              placeholder="6자 이상 입력"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete={tab === 'login' ? 'current-password' : 'new-password'}
              required
            />
          </div>

          {tab === 'signup' && (
            <div className="form-row">
              <div className="form-group">
                <label htmlFor="auth-name">이름</label>
                <input
                  id="auth-name"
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
                <label htmlFor="auth-nickname">별명</label>
                <input
                  id="auth-nickname"
                  className="input-control"
                  type="text"
                  placeholder="예: 왕볼따구"
                  value={nickname}
                  onChange={(e) => setNickname(e.target.value)}
                  autoComplete="nickname"
                  required
                />
              </div>
            </div>
          )}

          {error && (
            <div className="auth-error" role="alert">
              {error}
            </div>
          )}

          <button type="submit" className="btn btn-primary btn-block" disabled={busy}>
            {busy ? '처리 중...' : tab === 'login' ? '로그인하기' : '가입하고 학습 시작하기'}
          </button>
        </form>

        <p className="auth-hint">
          {cloud
            ? '실시간 동기화로 아이폰·아이패드 기록이 안전하게 이어집니다.'
            : '현재 로컬 저장 모드로 동작 중입니다.'}
        </p>
      </div>

      {cropSourceFile && (
        <AvatarCropModal
          file={cropSourceFile}
          onConfirm={(croppedFile, previewUrl) => {
            setAvatarFile(croppedFile);
            setAvatarPreview(previewUrl);
            setCropSourceFile(null);
          }}
          onCancel={() => setCropSourceFile(null)}
        />
      )}
    </section>
  );
}
