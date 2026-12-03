import { LOCAL_AUTH_KEY, TEACHER_NAME, TEACHER_NICKNAME } from '../constants';
import { createId } from './id';
import { deleteQuestionPhotos, uploadAvatarPhoto } from './image';
import { isSupabaseConfigured, supabase } from './supabase';

const EMAIL_DOMAIN = 'seolwol.local';
const USERNAME_PATTERN = /^[a-zA-Z0-9_]{3,20}$/;

export function normalizeUsername(raw) {
  return (raw || '').trim().toLowerCase();
}

export function validateUsername(raw) {
  const u = normalizeUsername(raw);
  if (!USERNAME_PATTERN.test(u)) {
    return '아이디는 영문, 숫자, 밑줄(_) 3~20자로 입력해 주세요.';
  }
  return null;
}

export function validatePassword(pw) {
  if (!pw || pw.length < 6) {
    return '비밀번호는 6자 이상으로 입력해 주세요.';
  }
  return null;
}

export function usernameToEmail(username) {
  return `${normalizeUsername(username)}@${EMAIL_DOMAIN}`;
}

/* ------------------------ 로컬 모드(Supabase 미설정) 인증 ------------------------ */

function loadLocalAuth() {
  try {
    const raw = localStorage.getItem(LOCAL_AUTH_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        users: Array.isArray(parsed.users) ? parsed.users : [],
        currentUserId: parsed.currentUserId || null,
      };
    }
  } catch (e) {
    console.error('로컬 인증 로드 실패:', e);
  }
  return { users: [], currentUserId: null };
}

function saveLocalAuth(store) {
  localStorage.setItem(LOCAL_AUTH_KEY, JSON.stringify(store));
}

async function hashLocalPassword(pw) {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const data = new TextEncoder().encode(`seolwol::${pw}`);
    const digest = await crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
  }
  return btoa(unescape(encodeURIComponent(pw)));
}

function toProfile(user) {
  if (!user) return null;
  return {
    id: user.id,
    username: user.username,
    name: user.name,
    nickname: user.nickname,
    avatarUrl: user.avatar_url || user.avatarUrl || '',
    role: user.role || 'student',
  };
}

/* ----------------------------- 통합 인증 API ----------------------------- */

/** 현재 로그인 세션과 프로필 복원 */
export async function getCurrentSessionProfile() {
  if (!isSupabaseConfigured || !supabase) {
    const store = loadLocalAuth();
    const user = store.users.find((u) => u.id === store.currentUserId);
    return toProfile(user);
  }

  const {
    data: { session },
  } = await supabase.auth.getSession();
  if (!session?.user) return null;

  const { data: row } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', session.user.id)
    .maybeSingle();

  if (row) return toProfile(row);

  // 프로필 행이 아직 없으면 메타데이터로 자동 생성
  const meta = session.user.user_metadata || {};
  const fallback = {
    id: session.user.id,
    username: meta.username || (session.user.email || '').split('@')[0] || 'user',
    name: meta.name || '학생',
    nickname: meta.nickname || '학생',
    role: 'student',
  };
  await supabase.from('profiles').upsert(fallback);
  return toProfile(fallback);
}

/** 아이디 + 비밀번호 로그인 */
export async function signInWithId({ username, password }) {
  const u = normalizeUsername(username);
  if (!u || !password) throw new Error('아이디와 비밀번호를 모두 입력해 주세요.');

  if (!isSupabaseConfigured || !supabase) {
    const store = loadLocalAuth();
    const user = store.users.find((x) => x.username === u);
    const hash = await hashLocalPassword(password);
    if (!user || user.passwordHash !== hash) {
      throw new Error('아이디 또는 비밀번호가 일치하지 않습니다.');
    }
    saveLocalAuth({ ...store, currentUserId: user.id });
    return toProfile(user);
  }

  const { data, error } = await supabase.auth.signInWithPassword({
    email: usernameToEmail(u),
    password,
  });
  if (error) {
    if (error.message?.includes('Email not confirmed')) {
      throw new Error(
        'Supabase 설정에서 "Confirm email"이 켜져 있습니다. Authentication > Providers > Email에서 꺼 주세요.'
      );
    }
    throw new Error('아이디 또는 비밀번호가 일치하지 않습니다.');
  }

  const { data: row } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', data.user.id)
    .maybeSingle();

  if (row) return toProfile(row);
  const meta = data.user.user_metadata || {};
  const profile = {
    id: data.user.id,
    username: meta.username || u,
    name: meta.name || u,
    nickname: meta.nickname || u,
    role: 'student',
  };
  await supabase.from('profiles').upsert(profile);
  return toProfile(profile);
}

/** 간편 회원가입 (이메일 없이 아이디 + 비밀번호 + 이름 + 별명 + 선택 프로필 사진) */
export async function signUpWithId({ username, password, name, nickname, avatarFile }) {
  const uErr = validateUsername(username);
  if (uErr) throw new Error(uErr);
  const pErr = validatePassword(password);
  if (pErr) throw new Error(pErr);
  const trimmedName = (name || '').trim();
  const trimmedNick = (nickname || '').trim();
  if (!trimmedName || !trimmedNick) throw new Error('이름과 별명을 모두 입력해 주세요.');

  const u = normalizeUsername(username);

  if (!isSupabaseConfigured || !supabase) {
    const store = loadLocalAuth();
    if (store.users.some((x) => x.username === u)) {
      throw new Error('이미 사용 중인 아이디입니다.');
    }
    const isDefaultTeacher = trimmedName === TEACHER_NAME && trimmedNick === TEACHER_NICKNAME;
    const newId = createId('usr');
    const avatarUrl = avatarFile ? await uploadAvatarPhoto(avatarFile, newId) : '';
    const newUser = {
      id: newId,
      username: u,
      passwordHash: await hashLocalPassword(password),
      name: trimmedName,
      nickname: trimmedNick,
      avatarUrl,
      role: isDefaultTeacher ? 'teacher' : 'student',
    };
    saveLocalAuth({ users: [...store.users, newUser], currentUserId: newUser.id });
    return toProfile(newUser);
  }

  const { data, error } = await supabase.auth.signUp({
    email: usernameToEmail(u),
    password,
    options: {
      data: { username: u, name: trimmedName, nickname: trimmedNick },
    },
  });
  if (error) {
    if (error.message?.toLowerCase().includes('already registered')) {
      throw new Error('이미 사용 중인 아이디입니다.');
    }
    throw new Error(error.message || '회원가입에 실패했습니다.');
  }
  if (!data.session) {
    throw new Error(
      '계정이 생성되었으나 이메일 인증이 켜져 있어 자동 로그인되지 않았습니다. Supabase > Authentication > Email에서 Confirm email을 꺼 주세요.'
    );
  }

  const avatarUrl = avatarFile ? await uploadAvatarPhoto(avatarFile, data.user.id) : '';
  const profileRow = {
    id: data.user.id,
    username: u,
    name: trimmedName,
    nickname: trimmedNick,
    avatar_url: avatarUrl,
    role: 'student',
  };
  let { error: profErr } = await supabase.from('profiles').upsert(profileRow);
  if (profErr && String(profErr.message || '').includes('avatar_url')) {
    // eslint-disable-next-line no-unused-vars
    const { avatar_url, ...legacyRow } = profileRow;
    ({ error: profErr } = await supabase.from('profiles').upsert(legacyRow));
  }
  if (profErr) {
    console.error('프로필 생성 오류:', profErr);
  }
  return toProfile(profileRow);
}

/** 이름·별명·프로필 사진 수정 (계정 ID는 유지되므로 기록이 끊기지 않음) */
export async function updateCurrentProfile(profile, { name, nickname, avatarFile, removeAvatar }) {
  const trimmedName = (name || '').trim();
  const trimmedNick = (nickname || '').trim();
  if (!trimmedName || !trimmedNick) throw new Error('이름과 별명을 모두 입력해 주세요.');

  const previousAvatar = profile.avatarUrl || '';
  let avatarUrl = removeAvatar ? '' : previousAvatar;
  if (avatarFile) {
    avatarUrl = await uploadAvatarPhoto(avatarFile, profile.id);
  }
  if ((avatarFile || removeAvatar) && previousAvatar && previousAvatar !== avatarUrl) {
    deleteQuestionPhotos([previousAvatar]);
  }

  if (!isSupabaseConfigured || !supabase) {
    const store = loadLocalAuth();
    const users = store.users.map((u) =>
      u.id === profile.id ? { ...u, name: trimmedName, nickname: trimmedNick, avatarUrl } : u
    );
    saveLocalAuth({ ...store, users });
    return { ...profile, name: trimmedName, nickname: trimmedNick, avatarUrl };
  }

  let { error } = await supabase
    .from('profiles')
    .update({
      name: trimmedName,
      nickname: trimmedNick,
      avatar_url: avatarUrl,
      updated_at: new Date().toISOString(),
    })
    .eq('id', profile.id);
  if (error && String(error.message || '').includes('avatar_url')) {
    ({ error } = await supabase
      .from('profiles')
      .update({
        name: trimmedName,
        nickname: trimmedNick,
        updated_at: new Date().toISOString(),
      })
      .eq('id', profile.id));
  }
  if (error) throw new Error('프로필을 저장하지 못했습니다.');
  return { ...profile, name: trimmedName, nickname: trimmedNick, avatarUrl };
}

export async function signOutAccount() {
  if (!isSupabaseConfigured || !supabase) {
    const store = loadLocalAuth();
    saveLocalAuth({ ...store, currentUserId: null });
    return;
  }
  await supabase.auth.signOut();
}

export function listLocalStudents() {
  const store = loadLocalAuth();
  return store.users.filter((u) => u.role !== 'teacher').map(toProfile);
}

/** 로그인 상태에서 비밀번호 변경 */
export async function changeAccountPassword(profile, newPassword) {
  const err = validatePassword(newPassword);
  if (err) throw new Error(err);

  if (!isSupabaseConfigured || !supabase) {
    const store = loadLocalAuth();
    const hash = await hashLocalPassword(newPassword);
    const users = store.users.map((u) =>
      u.id === profile.id ? { ...u, passwordHash: hash } : u
    );
    saveLocalAuth({ ...store, users });
    return;
  }

  const { error } = await supabase.auth.updateUser({ password: newPassword });
  if (error) {
    throw new Error(error.message || '비밀번호를 변경하지 못했습니다.');
  }
}

/** 교사가 학생 비밀번호를 임시 비밀번호로 초기화 (Supabase Edge Function 또는 로컬 폴백) */
export async function resetStudentPasswordByTeacher(studentId, newPassword) {
  const err = validatePassword(newPassword);
  if (err) throw new Error(err);

  if (!isSupabaseConfigured || !supabase) {
    const store = loadLocalAuth();
    const hash = await hashLocalPassword(newPassword);
    const users = store.users.map((u) =>
      u.id === studentId ? { ...u, passwordHash: hash } : u
    );
    saveLocalAuth({ ...store, users });
    return;
  }

  const { data, error } = await supabase.functions.invoke('reset-student-password', {
    body: { studentId, newPassword },
  });
  if (error || data?.error) {
    throw new Error(
      data?.error ||
        '비밀번호 초기화 함수(reset-student-password)가 아직 Supabase에 배포되지 않았습니다. README의 Edge Function 배포 가이드를 참고해 주세요.'
    );
  }
}
