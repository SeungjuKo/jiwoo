import { describe, expect, it } from 'vitest';
import {
  addDays,
  computeDDay,
  formatKoreanDate,
  formatStudyMinutes,
  getRecentDates,
  getTodayISO,
  isValidISODate,
} from '../date';
import { validatePassword, validateUsername, usernameToEmail } from '../auth';
import { resolveNextLesson } from '../mappers';
import { computeElapsedSeconds } from '../timer';
import { buildChecklistSummary, countGroupChecked, pruneChecklists } from '../checklist';
import { classifyHomeworks } from '../homework';
import { decodeSharePayload, encodeSharePayload, sanitizeHomework, sanitizeSubmission } from '../share';
import { buildDailyStats, computeStreak, summarizeDailyStats } from '../stats';

describe('date helpers', () => {
  it('validates and adds days accurately across month boundaries', () => {
    expect(isValidISODate('2026-12-03')).toBe(true);
    expect(isValidISODate('2026-12-3')).toBe(false);
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
    expect(getRecentDates('2026-12-03', 3)).toEqual(['2026-12-01', '2026-12-02', '2026-12-03']);
    expect(formatKoreanDate('2026-12-03')).toBe('2026년 12월 3일 (목)');
  });
});

describe('checklist helpers', () => {
  it('counts checked items and prunes expired dates', () => {
    const group = { id: 'g1', title: '테스트', items: ['a', 'b', 'c'] };
    const day = { g1_0: true, g1_2: true };
    expect(countGroupChecked(group, day)).toBe(2);

    const summary = buildChecklistSummary([group], day);
    expect(summary[0].checkedCount).toBe(2);
    expect(summary[0].totalCount).toBe(3);

    const pruned = pruneChecklists(
      { '2026-01-01': { g1_0: true }, '2026-12-01': { g1_0: true } },
      '2026-12-03',
      60
    );
    expect(Object.keys(pruned)).toEqual(['2026-12-01']);
  });
});

describe('homework classification', () => {
  it('splits today, overdue, upcoming, and pastDone', () => {
    const hws = [
      { id: '1', date: '2026-12-03' },
      { id: '2', date: '2026-12-01' },
      { id: '3', date: '2026-12-02' },
      { id: '4', date: '2026-12-05' },
    ];
    const done = new Set(['3']);
    const result = classifyHomeworks(hws, '2026-12-03', done);
    expect(result.today.map((h) => h.id)).toEqual(['1']);
    expect(result.overdue.map((h) => h.id)).toEqual(['2']);
    expect(result.pastDone.map((h) => h.id)).toEqual(['3']);
    expect(result.upcoming.map((h) => h.id)).toEqual(['4']);
  });
});

describe('share payload encode/decode & sanitization', () => {
  it('roundtrips UTF-8 Korean payloads without unescape/escape', () => {
    const hw = {
      id: 'hw_1',
      subject: 'math',
      date: '2026-12-03',
      category: '수학 개념복습',
      title: '백지 설명 연습',
      description: '논리적 오류 없이 정리',
    };
    const decoded = decodeSharePayload(encodeSharePayload(hw));
    expect(sanitizeHomework(decoded)).toMatchObject(hw);
  });

  it('rejects invalid subjects, dates, or missing fields', () => {
    expect(sanitizeHomework({ id: '1', subject: 'music', date: '2026-12-03', title: 'x' })).toBeNull();
    expect(sanitizeHomework({ id: '1', subject: 'math', date: 'invalid', title: 'x' })).toBeNull();
    expect(sanitizeSubmission({ id: '1', studentName: '', subjectId: 'math', date: '2026-12-03' })).toBeNull();
  });
});

describe('study stats & streak', () => {
  it('computes streak and daily completion rate', () => {
    const active = new Set(['2026-12-03', '2026-12-02', '2026-12-01', '2026-11-28']);
    expect(computeStreak(active, '2026-12-03')).toBe(3);

    const hws = [
      { id: 'a', date: '2026-12-02' },
      { id: 'b', date: '2026-12-03' },
      { id: 'c', date: '2026-12-03' },
    ];
    const daily = buildDailyStats({
      todayIso: '2026-12-03',
      days: 2,
      homeworks: hws,
      doneIds: new Set(['a', 'b']),
      submissions: [{ date: '2026-12-03' }],
    });
    const summary = summarizeDailyStats(daily);
    expect(summary).toEqual({ total: 3, done: 2, rate: 67, submittedDays: 1 });
  });
});

describe('auth & D-Day helpers', () => {
  it('validates username and password rules', () => {
    expect(validateUsername('jiwoo_01')).toBeNull();
    expect(validateUsername('ab')).not.toBeNull();
    expect(validateUsername('한글')).not.toBeNull();
    expect(usernameToEmail('JiWoo')).toBe('jiwoo@seolwol.local');
    expect(validatePassword('123456')).toBeNull();
    expect(validatePassword('12345')).not.toBeNull();
  });

  it('computes D-Day labels accurately', () => {
    expect(computeDDay('2026-12-03', '2026-12-03')).toEqual({ days: 0, label: 'D-DAY' });
    expect(computeDDay('2026-12-05', '2026-12-03')).toEqual({ days: 2, label: 'D-2' });
    expect(computeDDay('2026-12-01', '2026-12-03')).toEqual({ days: -2, label: 'D+2' });
  });
});

describe('study day cutoff, timer format & per-student schedule', () => {
  it('treats 00:00~03:59 as the previous study day', () => {
    expect(getTodayISO(new Date(2026, 11, 4, 1, 30))).toBe('2026-12-03');
    expect(getTodayISO(new Date(2026, 11, 4, 3, 59))).toBe('2026-12-03');
    expect(getTodayISO(new Date(2026, 11, 4, 4, 0))).toBe('2026-12-04');
  });

  it('formats study minutes cleanly', () => {
    expect(formatStudyMinutes(0)).toBe('0분');
    expect(formatStudyMinutes(45)).toBe('45분');
    expect(formatStudyMinutes(60)).toBe('1시간');
    expect(formatStudyMinutes(85)).toBe('1시간 25분');
  });

  it('resolves per-student next lesson with fallback to default', () => {
    const settings = {
      default: { date: '2026-12-06', time: '14:00', note: '공통' },
      byStudent: {
        s1: { date: '2026-12-05', time: '18:00', note: '지우' },
      },
    };
    expect(resolveNextLesson(settings, 's1').note).toBe('지우');
    expect(resolveNextLesson(settings, 's2').note).toBe('공통');
  });
});

describe('timestamp stopwatch helper', () => {
  it('computes accurate elapsed seconds across background time', () => {
    expect(computeElapsedSeconds({ accumulated: 120, startedAt: null }, 100000)).toBe(120);
    expect(computeElapsedSeconds({ accumulated: 120, startedAt: 10000 }, 75000)).toBe(185);
  });
});
