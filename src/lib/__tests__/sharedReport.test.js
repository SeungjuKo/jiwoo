import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createId } from '../id';
import { encodeSharePayload } from '../share';

const supabaseMocks = vi.hoisted(() => ({
  rpc: vi.fn(),
  maybeSingle: vi.fn(),
  from: vi.fn(),
  insert: vi.fn(),
}));

vi.mock('../supabase', () => ({
  isSupabaseConfigured: true,
  supabase: {
    rpc: supabaseMocks.rpc,
    from: supabaseMocks.from,
  },
}));

import { createSharedReportId, createSharedReportUrl, loadSharedReport } from '../sharedReport';

describe('createSharedReportId', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('crypto.randomUUID가 있으면 rep_ 접두사와 함께 사용한다', () => {
    const mockUuid = '12345678-1234-4123-8123-1234567890ab';
    const randomUUID = vi.fn(() => mockUuid);
    vi.stubGlobal('crypto', { randomUUID });

    expect(createSharedReportId()).toBe(`rep_${mockUuid}`);
    expect(randomUUID).toHaveBeenCalledTimes(1);
  });

  it('randomUUID가 없으면 crypto.getRandomValues로 128비트 이상 ID를 만들고 Math.random은 부르지 않는다', () => {
    const mathRandomSpy = vi.spyOn(Math, 'random');
    const getRandomValues = vi.fn((arr) => {
      for (let i = 0; i < arr.length; i += 1) {
        arr[i] = i + 1;
      }
      return arr;
    });
    vi.stubGlobal('crypto', { getRandomValues });

    const id = createSharedReportId();

    expect(getRandomValues).toHaveBeenCalledTimes(1);
    const passedArray = getRandomValues.mock.calls[0][0];
    expect(passedArray.byteLength).toBeGreaterThanOrEqual(16);
    expect(id).toMatch(/^rep_[0-9a-f]{32,}$/);
    expect(mathRandomSpy).not.toHaveBeenCalled();
  });

  it('randomUUID와 getRandomValues가 모두 없으면 오류를 던진다', () => {
    const mathRandomSpy = vi.spyOn(Math, 'random');
    vi.stubGlobal('crypto', undefined);

    expect(() => createSharedReportId()).toThrow();
    expect(mathRandomSpy).not.toHaveBeenCalled();
  });
});

describe('createSharedReportUrl', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    supabaseMocks.insert.mockResolvedValue({ error: null });
    supabaseMocks.from.mockReturnValue({ insert: supabaseMocks.insert });
    vi.stubGlobal('window', {
      location: {
        href: 'https://example.com/#/report',
        hash: '#/report',
      },
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('Supabase 연결 시 안전한 ID로 저장하고 공유 링크를 반환한다', async () => {
    const mockUuid = 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee';
    vi.stubGlobal('crypto', { randomUUID: vi.fn(() => mockUuid) });

    const url = await createSharedReportUrl({
      studentId: 'stu_1',
      studentName: '가나다',
      studentNickname: '별명',
      payload: { streak: 3 },
    });

    expect(supabaseMocks.from).toHaveBeenCalledWith('shared_reports');
    expect(supabaseMocks.insert).toHaveBeenCalledWith({
      id: `rep_${mockUuid}`,
      student_id: 'stu_1',
      student_name: '가나다',
      student_nickname: '별명',
      payload: { streak: 3 },
    });
    expect(url).toBe(`https://example.com/#/shared-report/rep_${mockUuid}`);
  });

  it('암호학적 난수 생성기가 없으면 폴백 링크로 내려가지 않고 실패한다', async () => {
    vi.stubGlobal('crypto', undefined);

    await expect(
      createSharedReportUrl({
        studentId: 'stu_1',
        studentName: '가나다',
        studentNickname: '별명',
        payload: { streak: 3 },
      })
    ).rejects.toThrow();
    expect(supabaseMocks.from).not.toHaveBeenCalled();
  });
});

describe('loadSharedReport', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    supabaseMocks.rpc.mockReturnValue({ maybeSingle: supabaseMocks.maybeSingle });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('inline 링크의 쿼리 파라미터를 디코딩해 반환한다', async () => {
    const sample = {
      studentName: '홍길동',
      studentNickname: '길동',
      payload: { today: '2026-12-23', streak: 5 },
    };
    const encoded = encodeURIComponent(encodeSharePayload(sample));
    vi.stubGlobal('window', {
      location: {
        hash: `#/shared-report/inline?d=${encoded}`,
      },
    });

    const loaded = await loadSharedReport('inline');

    expect(loaded).toEqual(sample);
    expect(supabaseMocks.rpc).not.toHaveBeenCalled();
  });

  it('inline 링크에 데이터가 없거나 손상되면 null을 반환한다', async () => {
    vi.stubGlobal('window', {
      location: {
        hash: '#/shared-report/inline?d=invalid-base64!!!',
      },
    });

    expect(await loadSharedReport('inline')).toBeNull();
  });

  it('빈 문자열·공백·문자열이 아닌 값은 RPC 호출 없이 null을 반환한다', async () => {
    expect(await loadSharedReport('')).toBeNull();
    expect(await loadSharedReport('   ')).toBeNull();
    expect(await loadSharedReport(null)).toBeNull();
    expect(await loadSharedReport(undefined)).toBeNull();
    expect(await loadSharedReport(123)).toBeNull();
    expect(supabaseMocks.rpc).not.toHaveBeenCalled();
  });

  it('유효한 reportId는 get_shared_report RPC를 호출하고 화면 형식으로 반환한다', async () => {
    supabaseMocks.maybeSingle.mockResolvedValue({
      data: {
        student_name: '김학생',
        student_nickname: '닉네임',
        payload: { today: '2026-12-23', streak: 4 },
        created_at: '2026-12-23T01:00:00Z',
      },
      error: null,
    });

    const loaded = await loadSharedReport('rep_abc123');

    expect(supabaseMocks.from).not.toHaveBeenCalled();
    expect(supabaseMocks.rpc).toHaveBeenCalledWith('get_shared_report', { p_id: 'rep_abc123' });
    expect(supabaseMocks.maybeSingle).toHaveBeenCalledTimes(1);
    expect(loaded).toEqual({
      studentName: '김학생',
      studentNickname: '닉네임',
      payload: { today: '2026-12-23', streak: 4 },
      createdAt: '2026-12-23T01:00:00Z',
    });
  });

  it('리포트가 없거나 오류가 발생하면 null을 반환한다', async () => {
    supabaseMocks.maybeSingle.mockResolvedValue({ data: null, error: null });
    expect(await loadSharedReport('rep_missing')).toBeNull();

    supabaseMocks.maybeSingle.mockResolvedValue({
      data: null,
      error: { message: 'rpc failed' },
    });
    expect(await loadSharedReport('rep_error')).toBeNull();
  });
});

describe('createId (기존 동작 유지)', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('randomUUID가 있으면 접두사와 함께 UUID를 반환한다', () => {
    const mockUuid = '00000000-0000-4000-8000-000000000001';
    vi.stubGlobal('crypto', { randomUUID: vi.fn(() => mockUuid) });

    expect(createId('hw')).toBe(`hw_${mockUuid}`);
    expect(createId()).toBe(mockUuid);
  });

  it('randomUUID가 없으면 기존 폴백 형식(타임스탬프-난수)을 유지한다', () => {
    vi.stubGlobal('crypto', undefined);
    vi.spyOn(Date, 'now').mockReturnValue(1700000000000);
    vi.spyOn(Math, 'random').mockReturnValue(0.123456789);

    const id = createId('hw');
    expect(id).toMatch(/^hw_[0-9a-z]+-[0-9a-z]+$/);
  });
});
