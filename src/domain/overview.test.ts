import { describe, expect, it } from 'vitest';
import { normalizeDraft, type Campaign, type CampaignInput } from './campaign';
import { addDays, buildOverview, daysBetween, dueLabel, weekRange } from './overview';

function campaign(id: string, input: Omit<CampaignInput, 'brandName'>): Campaign {
  return { id, ...normalizeDraft({ brandName: id, ...input }), createdAt: '', updatedAt: '' };
}

// 2026-12-03 (목)
const TODAY = '2026-12-03';

describe('날짜 계산', () => {
  it('daysBetween·addDays는 달과 해를 넘어도 맞다', () => {
    expect(daysBetween('2026-12-30', '2027-01-02')).toBe(3);
    expect(daysBetween('2026-12-03', '2026-12-01')).toBe(-2);
    expect(addDays('2026-02-27', 2)).toBe('2026-03-01');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
  });

  it.each([
    ['2026-12-03', '2026-11-30', '2026-12-06'], // 목
    ['2026-11-30', '2026-11-30', '2026-12-06'], // 월
    ['2026-12-06', '2026-11-30', '2026-12-06'], // 일
  ])('%s가 속한 주는 %s ~ %s (월~일)', (today, start, end) => {
    expect(weekRange(today)).toEqual({ start, end });
  });

  it.each([
    [0, '오늘'],
    [1, '내일'],
    [2, 'D-2'],
    [-3, '3일 지남'],
  ])('남은 일수 %i → %s', (days, label) => {
    expect(dueLabel(days)).toBe(label);
  });
});

describe('buildOverview: 상단 요약', () => {
  const campaigns = [
    campaign('a', { rate: 300000, milestones: { upload: { date: '2026-12-20' } } }),
    campaign('b', { rate: 200000, paidAmount: 50000, paidAt: '2026-12-01', milestones: { upload: { date: '2026-12-05' } } }),
    campaign('c', { rate: 100000, paidAmount: 100000, paidAt: '2026-11-28', milestones: { upload: { date: '2026-11-20' } } }),
    campaign('d', { rate: 0, milestones: { upload: { date: '2027-01-10' } } }),
  ];

  it('이번 달 확정 수익은 이번 달 업로드 예정 건의 합의 금액', () => {
    expect(buildOverview(campaigns, TODAY)).toMatchObject({ confirmedThisMonth: 500000, confirmedCount: 2 });
  });

  it('이번 달 입금은 입금일이 이번 달인 실입금액', () => {
    expect(buildOverview(campaigns, TODAY)).toMatchObject({ paidThisMonth: 50000, paidCount: 1 });
  });

  it('미입금 금액은 전체 기준', () => {
    expect(buildOverview(campaigns, TODAY)).toMatchObject({ unpaid: 450000, unpaidCount: 2 });
  });
});

describe('buildOverview: 이번 주 마감·마감 임박', () => {
  const campaigns = [
    campaign('a', {
      milestones: {
        planning: { done: true, date: '2026-12-01' },
        draft: { date: '2026-12-04' }, // 내일
        final: { date: '2026-12-10' }, // 다음 주
      },
    }),
    campaign('b', { milestones: { upload: { date: '2026-12-05' } } }), // D-2
    campaign('c', { milestones: { draft: { date: '2026-12-01' } } }), // 2일 지남
    campaign('d', { milestones: { upload: { date: '2026-12-06' } } }), // D-3, 이번 주 일요일
    campaign('e', { milestones: { payment: { date: '2026-12-03' } } }), // 대금 지급은 작업 마감이 아님
  ];
  const o = buildOverview(campaigns, TODAY);

  it('이번 주 마감은 이번 주 월~일의 끝나지 않은 작업 일정 (완료·대금 지급 제외)', () => {
    expect(o.dueThisWeek.map((d) => `${d.campaignId}:${d.milestone}`)).toEqual([
      'c:draft',
      'a:draft',
      'b:upload',
      'd:upload',
    ]);
  });

  it('마감 임박은 D-2 이내이거나 이미 지난 일정, 날짜순', () => {
    expect(o.urgent.map((d) => [d.campaignId, d.label, d.daysLeft])).toEqual([
      ['c', '초안 제작', -2],
      ['a', '초안 제작', 1],
      ['b', '업로드 일자', 2],
    ]);
  });
});

describe('buildOverview: 입금 지연', () => {
  it('대금 지급일이 지났고 지급 미완료·미입금 잔액이 있는 건만', () => {
    const campaigns = [
      campaign('late', { rate: 100000, paidAmount: 30000, milestones: { payment: { date: '2026-11-25' } } }),
      campaign('paid', { rate: 100000, paidAmount: 100000, milestones: { payment: { date: '2026-11-25' } } }),
      campaign('checked', { rate: 100000, milestones: { payment: { date: '2026-11-25', done: true } } }),
      campaign('today', { rate: 100000, milestones: { payment: { date: TODAY } } }),
      campaign('free', { rate: 0, milestones: { payment: { date: '2026-11-25' } } }),
    ];
    expect(buildOverview(campaigns, TODAY).overduePayments).toEqual([
      { campaignId: 'late', brandName: 'late', date: '2026-11-25', daysOverdue: 8, unpaid: 70000 },
    ]);
  });
});
