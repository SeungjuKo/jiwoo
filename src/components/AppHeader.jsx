import Avatar from './Avatar';
import {
  BookIcon,
  ChartIcon,
  CloudIcon,
  HomeIcon,
  LogoutIcon,
  MoonIcon,
  StarIcon,
  SunIcon,
} from './Icons';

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
  let syncFullLabel = '로컬 저장';
  let syncClass = 'icon-chip sync-pill';
  if (cloud) {
    if (!online) {
      syncFullLabel = '오프라인';
      syncClass += ' offline';
    } else {
      syncFullLabel = syncing ? '동기화 중' : '동기화';
      syncClass += ' online';
    }
  }

  const studentTabs = [
    {
      id: 'home',
      Icon: HomeIcon,
      label: '홈',
      shortLabel: '홈',
      active: !currentSection || currentSection === 'subject',
      path: '/',
    },
    {
      id: 'problems',
      Icon: StarIcon,
      label: '별표·세모',
      shortLabel: '별표·세모',
      active: currentSection === 'problems',
      badge: unresolvedProblemsCount,
      path: '/problems',
    },
    {
      id: 'history',
      Icon: BookIcon,
      label: '제출 기록',
      shortLabel: '제출 기록',
      active: currentSection === 'history',
      path: '/history',
    },
    {
      id: 'report',
      Icon: ChartIcon,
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
            <button
              type="button"
              className="profile-trigger"
              onClick={onEditProfile}
              title="프로필 및 비밀번호 수정"
            >
              <Avatar src={profile.avatarUrl} name={profile.name} size={38} />
              <div className="profile-trigger-text">
                <div className="profile-name-row">
                  <span className="user-greeting">{profile.name}</span>
                  {isTeacher && <span className="teacher-badge">교사</span>}
                </div>
                <span className="user-nick">{profile.nickname}</span>
              </div>
            </button>

            <div className="header-actions">
              {cloud && (
                <button
                  type="button"
                  className={syncClass}
                  onClick={onRefresh}
                  title="최신 데이터 새로고침"
                  aria-label={syncFullLabel}
                >
                  <CloudIcon width={15} height={15} />
                  <span className="sync-text-full">{syncFullLabel}</span>
                </button>
              )}
              <button
                type="button"
                className="icon-chip"
                onClick={onToggleTheme}
                aria-label={isDark ? '라이트 모드로 전환' : '다크 모드로 전환'}
                title={isDark ? '라이트 모드' : '다크 모드'}
              >
                {isDark ? <SunIcon width={16} height={16} /> : <MoonIcon width={16} height={16} />}
              </button>
              <button
                type="button"
                className="icon-chip"
                onClick={onSignOut}
                aria-label="로그아웃"
                title="로그아웃"
              >
                <LogoutIcon width={15} height={15} />
                <span className="sync-text-full">로그아웃</span>
              </button>
            </div>
          </div>

          <div className="header-nav-group">
            {!isTeacherView && (
              <nav className="mode-switch desktop-student-nav" aria-label="학생 메뉴">
                {studentTabs.map((t) => {
                  const IconComp = t.Icon;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      className={`mode-btn ${t.active ? 'active' : ''}`}
                      aria-current={t.active ? 'page' : undefined}
                      onClick={() => onNavigate(t.path)}
                    >
                      <IconComp width={15} height={15} />
                      <span>{t.label}</span>
                      {t.badge > 0 && <span className="tab-badge">{t.badge}</span>}
                    </button>
                  );
                })}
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
          {studentTabs.map((t) => {
            const IconComp = t.Icon;
            return (
              <button
                key={t.id}
                type="button"
                className={`bottom-nav-btn ${t.active ? 'active' : ''}`}
                aria-current={t.active ? 'page' : undefined}
                onClick={() => onNavigate(t.path)}
              >
                <span className="bottom-nav-icon" aria-hidden="true">
                  <IconComp width={20} height={20} />
                  {t.badge > 0 && <span className="bottom-nav-badge">{t.badge}</span>}
                </span>
                <span className="bottom-nav-label">{t.shortLabel}</span>
              </button>
            );
          })}
        </nav>
      )}
    </>
  );
}
