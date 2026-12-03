export default function AppHeader({
  profile,
  isTeacher,
  isTeacherView,
  currentSection,
  cloud,
  syncing,
  online,
  unresolvedProblemsCount,
  isDark,
  onToggleTheme,
  onEditProfile,
  onSignOut,
  onRefresh,
  onNavigate,
}) {
  let syncLabel = '💾 로컬';
  let syncFullLabel = '💾 로컬 저장';
  let syncClass = 'sync-pill';
  if (cloud) {
    if (!online) {
      syncLabel = '📴';
      syncFullLabel = '📴 오프라인';
      syncClass += ' offline';
    } else {
      syncLabel = syncing ? '🔄' : '☁️';
      syncFullLabel = syncing ? '🔄 동기화 중...' : '☁️ 실시간 동기화';
      syncClass += ' online';
    }
  }

  const studentTabs = [
    {
      id: 'home',
      icon: '🏠',
      label: '홈',
      shortLabel: '홈',
      active: !currentSection || currentSection === 'subject',
      path: '/',
    },
    {
      id: 'problems',
      icon: '⭐',
      label: '별표·세모',
      shortLabel: '별표·세모',
      active: currentSection === 'problems',
      badge: unresolvedProblemsCount,
      path: '/problems',
    },
    {
      id: 'history',
      icon: '📚',
      label: '제출 기록',
      shortLabel: '제출 기록',
      active: currentSection === 'history',
      path: '/history',
    },
    {
      id: 'report',
      icon: '📄',
      label: '주간 리포트',
      shortLabel: '리포트',
      active: currentSection === 'report',
      path: '/report',
    },
  ];

  return (
    <>
      <header className="app-header no-print">
        <div className="header-inner">
          <div className="user-meta">
            <div className="user-identity">
              {isTeacher && <span className="teacher-badge">교사</span>}
              <span className="user-greeting">
                {profile.name} <span className="user-nick">({profile.nickname})</span>
              </span>
            </div>
            <div className="header-actions">
              <button
                type="button"
                className="edit-profile-btn"
                onClick={onToggleTheme}
                aria-label={isDark ? '라이트 모드로 전환' : '다크 모드로 전환'}
                title={isDark ? '라이트 모드로 전환' : '다크 모드로 전환'}
              >
                {isDark ? '☀️' : '🌙'}
              </button>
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
                  aria-label={syncFullLabel}
                >
                  <span className="sync-text-full">{syncFullLabel}</span>
                  <span className="sync-text-short" aria-hidden="true">
                    {syncLabel}
                  </span>
                </button>
              ) : (
                <span className={syncClass}>
                  <span className="sync-text-full">{syncFullLabel}</span>
                  <span className="sync-text-short" aria-hidden="true">
                    {syncLabel}
                  </span>
                </span>
              )}
            </div>
          </div>

          <div className="header-nav-group">
            {!isTeacherView && (
              <nav className="mode-switch desktop-student-nav" aria-label="학생 메뉴">
                {studentTabs.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    className={`mode-btn ${t.active ? 'active' : ''}`}
                    aria-current={t.active ? 'page' : undefined}
                    onClick={() => onNavigate(t.path)}
                  >
                    {t.icon} {t.label}
                    {t.badge > 0 && <span className="tab-badge">{t.badge}</span>}
                  </button>
                ))}
              </nav>
            )}

            {isTeacher && (
              <nav className="mode-switch mode-role-switch" aria-label="앱 모드 전환">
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

      {!isTeacherView && (
        <nav className="mobile-bottom-nav no-print" aria-label="모바일 하단 메뉴">
          {studentTabs.map((t) => (
            <button
              key={t.id}
              type="button"
              className={`bottom-nav-btn ${t.active ? 'active' : ''}`}
              aria-current={t.active ? 'page' : undefined}
              onClick={() => onNavigate(t.path)}
            >
              <span className="bottom-nav-icon" aria-hidden="true">
                {t.icon}
                {t.badge > 0 && <span className="bottom-nav-badge">{t.badge}</span>}
              </span>
              <span className="bottom-nav-label">{t.shortLabel}</span>
            </button>
          ))}
        </nav>
      )}
    </>
  );
}
