import { SCHOOL_NAME } from '../constants';

export default function AppHeader({
  profile,
  isTeacher,
  isTeacherView,
  cloud,
  syncing,
  online,
  onEditProfile,
  onRefresh,
  onNavigate,
}) {
  let syncLabel = '💾 로컬 저장 모드';
  let syncClass = 'sync-pill';
  if (cloud) {
    if (!online) {
      syncLabel = '📴 오프라인';
      syncClass += ' offline';
    } else {
      syncLabel = syncing ? '🔄 동기화 중...' : '☁️ 실시간 동기화';
      syncClass += ' online';
    }
  }

  return (
    <header className="app-header">
      <div className="header-inner">
        <div className="user-meta">
          <span className="school-pill">{SCHOOL_NAME}</span>
          {isTeacher && <span className="teacher-badge">교사 모드</span>}
          <span className="user-greeting">
            {profile.name} ({profile.nickname})
          </span>
          <button type="button" className="edit-profile-btn" onClick={onEditProfile}>
            정보 수정
          </button>
          {cloud ? (
            <button
              type="button"
              className={syncClass}
              onClick={onRefresh}
              title="클릭하여 최신 데이터 새로고침"
            >
              {syncLabel}
            </button>
          ) : (
            <span
              className={syncClass}
              title="Supabase 환경변수가 아직 설정되지 않아 로컬 모드로 동작 중"
            >
              {syncLabel}
            </span>
          )}
        </div>

        {isTeacher && (
          <nav className="mode-switch" aria-label="앱 모드 전환">
            <button
              type="button"
              className={`mode-btn ${isTeacherView ? 'active' : ''}`}
              aria-current={isTeacherView ? 'page' : undefined}
              onClick={() => onNavigate('/teacher/submissions')}
            >
              교사용 (제출 확인·전송)
            </button>
            <button
              type="button"
              className={`mode-btn ${!isTeacherView ? 'active' : ''}`}
              aria-current={!isTeacherView ? 'page' : undefined}
              onClick={() => onNavigate('/')}
            >
              학생 화면 미리보기
            </button>
          </nav>
        )}
      </div>
    </header>
  );
}
