import { SCHOOL_NAME } from '../constants';

export default function AppHeader({
  profile,
  isTeacher,
  isTeacherView,
  currentSection,
  cloud,
  syncing,
  online,
  unresolvedProblemsCount,
  onEditProfile,
  onSignOut,
  onRefresh,
  onNavigate,
}) {
  let syncLabel = '💾 로컬 저장';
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
    <header className="app-header no-print">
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
          <button type="button" className="edit-profile-btn" onClick={onSignOut}>
            로그아웃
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
            <span className={syncClass}>{syncLabel}</span>
          )}
        </div>

        <div className="header-nav-group">
          {!isTeacherView && (
            <nav className="mode-switch" aria-label="학생 메뉴">
              <button
                type="button"
                className={`mode-btn ${!currentSection || currentSection === 'subject' ? 'active' : ''}`}
                onClick={() => onNavigate('/')}
              >
                🏠 홈
              </button>
              <button
                type="button"
                className={`mode-btn ${currentSection === 'problems' ? 'active' : ''}`}
                onClick={() => onNavigate('/problems')}
              >
                ⭐ 별표·세모
                {unresolvedProblemsCount > 0 && (
                  <span className="tab-badge">{unresolvedProblemsCount}</span>
                )}
              </button>
              <button
                type="button"
                className={`mode-btn ${currentSection === 'history' ? 'active' : ''}`}
                onClick={() => onNavigate('/history')}
              >
                📚 제출 기록
              </button>
              <button
                type="button"
                className={`mode-btn ${currentSection === 'report' ? 'active' : ''}`}
                onClick={() => onNavigate('/report')}
              >
                📄 주간 리포트
              </button>
            </nav>
          )}

          {isTeacher && (
            <nav className="mode-switch" aria-label="앱 모드 전환">
              <button
                type="button"
                className={`mode-btn ${isTeacherView ? 'active' : ''}`}
                aria-current={isTeacherView ? 'page' : undefined}
                onClick={() => onNavigate('/teacher/submissions')}
              >
                교사용
              </button>
              <button
                type="button"
                className={`mode-btn ${!isTeacherView ? 'active' : ''}`}
                aria-current={!isTeacherView ? 'page' : undefined}
                onClick={() => onNavigate('/')}
              >
                학생 화면
              </button>
            </nav>
          )}
        </div>
      </div>
    </header>
  );
}
