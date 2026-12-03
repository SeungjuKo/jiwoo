import { useCallback, useEffect, useState } from 'react';

function parseHash() {
  const raw = window.location.hash.replace(/^#/, '') || '/';
  const path = raw.startsWith('/') ? raw : `/${raw}`;
  return path.split('/').filter(Boolean);
}

/**
 * 해시 기반 라우터 (#/subject/math 등).
 * 브라우저 뒤로가기/앞으로가기, 새로고침 시 현재 화면이 유지된다.
 */
export function useHashRoute() {
  const [segments, setSegments] = useState(parseHash);

  useEffect(() => {
    const onChange = () => setSegments(parseHash());
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);

  const navigate = useCallback((path, { replace = false } = {}) => {
    const target = `#${path.startsWith('/') ? path : `/${path}`}`;
    if (window.location.hash === target) return;
    if (replace) {
      window.history.replaceState(null, '', target);
      setSegments(parseHash());
    } else {
      window.location.hash = target;
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  return { segments, navigate };
}
