import { describe, expect, it } from 'vitest';
import { deriveStatus, emptyMilestones, normalizeDraft, type Campaign, type CampaignInput } from './campaign';
import {
  buildSettlementChecks,
  defaultPaymentDate,
  fillPaymentDateOnUpload,
  recordPayment,
} from './settlementCheck';

function campaign(id: string, input: Omit<CampaignInput, 'brandName'>): Campaign {
  return { id, ...normalizeDraft({ brandName: id, ...input }), createdAt: '', updatedAt: '' };
}

const TODAY = '2026-12-05';

describe('defaultPaymentDate: 업로드일 기준 다음 달 마지막 날', () => {
  it.each([
    ['2026-12-05', '2027-01-31'], // 해 넘김
    ['2027-01-31', '2027-02-28'], // 평년 2월
    ['2028-01-10', '2028-02-29'], // 윤년 2월
    ['2026-03-31', '2026-04-30'],
  ])('%s → %s', (upload, expected) => {
    expect(defaultPaymentDate(upload)).toBe(expected);
  });
});

describe('fillPaymentDateOnUpload', () => {
  const before = emptyMilestones();
  const uploaded = (patch: Partial<ReturnType<typeof emptyMilestones>> = {}) => ({
    ...before,
    upload: { date: '2026-12-05', done: true, memo: '' },
    ...patch,
  });

  it('업로드가 완료로 바뀌고 대금 지급일이 비어 있으면 기본 지급일을 채운다', () => {
    expect(fillPaymentDateOnUpload(before, uploaded(), TODAY).payment.date).toBe('2027-01-31');
  });

  it('업로드 일자가 없으면 완료 처리한 날을 기준으로 한다', () => {
    const after = uploaded({ upload: { date: null, done: true, memo: '' } });
    expect(fillPaymentDateOnUpload(before, after, '2026-11-20').payment.date).toBe('2026-12-31');
  });

  it('이미 지급일이 있으면 그대로 둔다', () => {
    const after = uploaded({ payment: { date: '2026-12-20', done: false, memo: '' } });
    expect(fillPaymentDateOnUpload(before, after, TODAY).payment.date).toBe('2026-12-20');
  });

  it('원래 업로드 완료였거나 업로드가 아직이면 바꾸지 않는다', () => {
    const already = uploaded();
    expect(fillPaymentDateOnUpload(already, already, TODAY).payment.date).toBeNull();
    expect(fillPaymentDateOnUpload(before, before, TODAY).payment.date).toBeNull();
  });
});

describe('buildSettlementChecks: 정산 확인 목록', () => {
  const uploadDone = { date: '2026-11-20', done: true };
  const campaigns = [
    campaign('due', { rate: 100000, milestones: { upload: uploadDone, payment: { date: '2026-12-01' } } }),
    campaign('today', { rate: 100000, paidAmount: 40000, milestones: { upload: uploadDone, payment: { date: TODAY } } }),
    campaign('later', { rate: 100000, milestones: { upload: uploadDone, payment: { date: '2026-12-31' } } }),
    campaign('nodate', { rate: 100000, milestones: { upload: uploadDone } }),
    campaign('fullpaid', { rate: 100000, paidAmount: 100000, milestones: { upload: uploadDone, payment: { date: '2026-11-30' } } }),
    campaign('settled', { rate: 100000, milestones: { upload: uploadDone, payment: { date: '2026-11-30', done: true } } }),
    campaign('notyet', { rate: 100000, milestones: { payment: { date: '2026-11-30' } } }),
  ];
  const checks = buildSettlementChecks(campaigns, TODAY);

  it('업로드 완료·대금 지급 미완료 건만, 지급일 순 (미정은 맨 뒤)', () => {
    expect(checks.map((c) => c.campaignId)).toEqual(['fullpaid', 'due', 'today', 'later', 'nodate']);
  });

  it('지급일이 오늘이거나 지났고 미입금 잔액이 있으면 due', () => {
    expect(Object.fromEntries(checks.map((c) => [c.campaignId, c.state]))).toEqual({
      fullpaid: 'upcoming',
      due: 'due',
      today: 'due',
      later: 'upcoming',
      nodate: 'no_date',
    });
    expect(checks.find((c) => c.campaignId === 'today')).toMatchObject({ daysLeft: 0, unpaid: 60000 });
  });
});

describe('recordPayment: 입금 처리', () => {
  const base = campaign('a', {
    rate: 100000,
    milestones: {
      planning: { done: true },
      draft: { done: true },
      final: { done: true },
      upload: { done: true },
      payment: { date: '2026-12-01' },
    },
  });

  it('합의 금액 이상 들어오면 대금 지급 완료 → 정산 완료', () => {
    const r = recordPayment(base, { amount: 100000, paidAt: TODAY });
    expect(r).toMatchObject({ paidAmount: 100000, paidAt: TODAY });
    expect(r.milestones.payment).toMatchObject({ done: true, date: '2026-12-01' });
    expect(deriveStatus(r.milestones)).toBe('paid');
  });

  it('덜 들어오면 부분 입금으로 기록만 하고 대금 지급은 미완료', () => {
    const r = recordPayment(base, { amount: 30000, paidAt: TODAY });
    expect(r.paidAmount).toBe(30000);
    expect(r.milestones.payment.done).toBe(false);
    expect(deriveStatus(r.milestones)).toBe('uploaded');
  });
});
