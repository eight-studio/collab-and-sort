import { describe, expect, it } from 'vitest';
import {
  deriveStatus,
  emptyMilestones,
  isValidDate,
  MILESTONE_KEYS,
  MILESTONE_LABELS,
  milestonesForStatus,
  normalizeDraft,
  STATUSES,
  STATUS_LABELS,
  ValidationError,
  type Milestones,
} from './campaign';

function doneUpTo(count: number): Milestones {
  const m = emptyMilestones();
  MILESTONE_KEYS.slice(0, count).forEach((k) => (m[k].done = true));
  return m;
}

describe('상수', () => {
  it('진행상태 6단계와 핵심 일정 5단계가 정해진 순서로 정의되어 있다', () => {
    expect(STATUSES.map((s) => STATUS_LABELS[s])).toEqual([
      '기획안 작성',
      '초안 제작',
      '최종본 제작',
      '업로드 대기',
      '업로드 완료',
      '정산 완료',
    ]);
    expect(MILESTONE_KEYS.map((k) => MILESTONE_LABELS[k])).toEqual([
      '기획안 작성',
      '초안 제작',
      '최종본 제작',
      '업로드 일자',
      '대금 지급',
    ]);
  });
});

describe('deriveStatus: 마일스톤 → 진행상태', () => {
  it.each([
    [0, 'planning'],
    [1, 'draft'],
    [2, 'final'],
    [3, 'upload_waiting'],
    [4, 'uploaded'],
    [5, 'paid'],
  ] as const)('앞에서부터 %i개 완료 → %s', (count, status) => {
    expect(deriveStatus(doneUpTo(count))).toBe(status);
  });

  it('중간이 비어 있으면 비어 있는 첫 단계가 현재 상태다', () => {
    const m = emptyMilestones();
    m.planning.done = true;
    m.final.done = true; // 초안 제작을 건너뜀
    expect(deriveStatus(m)).toBe('draft');
  });
});

describe('milestonesForStatus: 진행상태 → 마일스톤', () => {
  it('고른 상태 이전 단계는 완료, 이후는 미완료로 맞추고 날짜·메모는 그대로 둔다', () => {
    const m = doneUpTo(5);
    m.upload.date = '2026-12-01';
    m.upload.memo = '메모';
    const next = milestonesForStatus(m, 'final');
    expect(MILESTONE_KEYS.map((k) => next[k].done)).toEqual([true, true, false, false, false]);
    expect(next.upload).toMatchObject({ date: '2026-12-01', memo: '메모' });
  });

  it('모든 상태에서 왕복하면 같은 상태가 나온다', () => {
    for (const status of STATUSES) {
      expect(deriveStatus(milestonesForStatus(emptyMilestones(), status))).toBe(status);
    }
  });

  it('원본을 바꾸지 않는다', () => {
    const m = emptyMilestones();
    milestonesForStatus(m, 'paid');
    expect(m.payment.done).toBe(false);
  });
});

describe('normalizeDraft', () => {
  it('브랜드명만 주면 나머지를 빈 값으로 채운다', () => {
    const d = normalizeDraft({ brandName: '  테스트 브랜드 ' });
    expect(d).toEqual({
      brandName: '테스트 브랜드',
      rate: 0,
      taxType: 'unspecified',
      secondaryUsage: false,
      platforms: [],
      formats: [],
      note: '',
      milestones: emptyMilestones(),
      paidAmount: 0,
      paidAt: null,
    });
  });

  it('플랫폼은 중복 없이 정해진 순서로 정리한다', () => {
    expect(normalizeDraft({ brandName: 'x', platforms: ['tiktok', 'instagram', 'tiktok'] }).platforms).toEqual([
      'instagram',
      'tiktok',
    ]);
  });

  it('콘텐츠 형식도 중복 없이 정해진 순서로 정리한다', () => {
    expect(normalizeDraft({ brandName: 'x', formats: ['longform', 'reels', 'reels'] }).formats).toEqual([
      'reels',
      'longform',
    ]);
  });

  it.each([
    [{ brandName: '   ' }, '브랜드명'],
    [{ brandName: 'x', rate: -1 }, 'rate'],
    [{ brandName: 'x', rate: 1.5 }, 'rate'],
    [{ brandName: 'x', platforms: ['facebook' as never] }, 'platforms'],
    [{ brandName: 'x', formats: ['live' as never] }, 'formats'],
    [{ brandName: 'x', taxType: 'vat' as never }, 'taxType'],
    [{ brandName: 'x', paidAmount: -100 }, 'paidAmount'],
    [{ brandName: 'x', paidAt: '2026-13-01' }, 'paidAt'],
    [{ brandName: 'x', milestones: { upload: { date: '2026/12/01' } } }, 'milestones.upload.date'],
    [{ brandName: 'x', milestones: { payment: { date: '2026-02-30' } } }, 'milestones.payment.date'],
  ])('잘못된 입력 %o 은 거부한다 (%s)', (input, hint) => {
    expect(() => normalizeDraft(input)).toThrow(ValidationError);
    expect(() => normalizeDraft(input)).toThrow(hint);
  });
});

describe('isValidDate', () => {
  it('실제로 있는 날짜만 받는다', () => {
    expect(isValidDate('2028-02-29')).toBe(true);
    expect(isValidDate('2027-02-29')).toBe(false);
    expect(isValidDate('2026-12-1')).toBe(false);
  });
});
