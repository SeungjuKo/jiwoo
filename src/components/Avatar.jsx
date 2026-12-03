/** 동그란 프로필 아바타 (사진이 없으면 이름 첫 글자 표시) */
export default function Avatar({ src, name, size = 36, className = '' }) {
  const initial = ((name || '학').trim()[0] || '학').toUpperCase();
  return (
    <span
      className={`user-avatar ${className}`}
      style={{ width: size, height: size, fontSize: Math.round(size * 0.42) }}
    >
      {src ? <img src={src} alt={`${name || '사용자'} 프로필`} /> : initial}
    </span>
  );
}
