import { describe, expect, it } from 'vitest';
import { normalizeDraft, type Campaign, type CampaignInput, type Expense } from './campaign';
import { campaignSettlement, paymentStatusOf, settle, settlementTotals } from './settlement';

function campaign(id: string, input: Omit<CampaignInput, 'brandName'>): Campaign {
  return { id, ...normalizeDraft({ brandName: id, ...input }), createdAt: '', updatedAt: '' };
}

let seq = 0;
function expense(campaignId: string | null, amount: number): Expense {
  return {
    id: `e${++seq}`,
    campaignId,
    category: 'other',
    amount,
    spentAt: '2026-11-01',
    memo: '',
    createdAt: '',
    updatedAt: '',
  };
}

describe('paymentStatusOf', () => {
  it.each([
    [0, 0, 'no_amount'],
    [100, 0, 'unpaid'],
    [100, 40, 'partial'],
    [100, 100, 'paid'],
    [100, 120, 'paid'],
    [0, 50, 'paid'],
  ] as const)('합의 %i원, 입금 %i원 → %s', (agreed, paid, status) => {
    expect(paymentStatusOf(agreed, paid)).toBe(status);
  });
});

describe('settle: 건별 정산', () => {
  it('미입금 잔액 = 합의 금액 − 실입금액, 순수익 = 실입금액 − 지출', () => {
    expect(settle(500000, 200000, 70000)).toEqual({
      agreed: 500000,
      paid: 200000,
      unpaid: 300000,
      expenses: 70000,
      net: 130000,
      expectedNet: 430000,
      status: 'partial',
    });
  });

  it('초과 입금이면 미입금 잔액은 0', () => {
    expect(settle(100, 150, 0).unpaid).toBe(0);
  });

  it('지출이 입금보다 크면 순수익은 음수', () => {
    expect(settle(100000, 0, 30000).net).toBe(-30000);
  });

  it('과세/정산 구분은 계산에 영향을 주지 않는다', () => {
    const a = campaign('a', { rate: 1000000, taxType: 'withholding' });
    const b = campaign('b', { rate: 1000000, taxType: 'tax_invoice' });
    expect(campaignSettlement(a, []).unpaid).toBe(1000000);
    expect(campaignSettlement(b, []).unpaid).toBe(1000000);
  });

  it('그 건에 귀속된 지출만 더한다', () => {
    const a = campaign('a', { rate: 100000, paidAmount: 100000 });
    const list = [expense('a', 10000), expense('a', 5000), expense('b', 99999), expense(null, 77777)];
    expect(campaignSettlement(a, list)).toMatchObject({ expenses: 15000, net: 85000, status: 'paid' });
  });
});

describe('settlementTotals: 전체 정산', () => {
  const campaigns = [
    campaign('a', { rate: 300000, paidAmount: 300000 }), // 입금 완료
    campaign('b', { rate: 200000, paidAmount: 50000 }), // 부분 입금
    campaign('c', { rate: 100000 }), // 미입금
    campaign('d', { rate: 0 }), // 금액 미정
  ];
  const expenses = [expense('a', 20000), expense('b', 10000), expense(null, 15000)];

  it('총 합의액·입금 완료·미입금 잔액·지출·순수익을 집계한다', () => {
    expect(settlementTotals(campaigns, expenses)).toEqual({
      agreed: 600000,
      paid: 350000,
      unpaid: 250000,
      campaignExpenses: 30000,
      operatingExpenses: 15000,
      totalExpenses: 45000,
      net: 305000,
      unpaidCount: 2,
    });
  });

  it('입금을 반영하면 미입금이 줄고 순수익이 늘어난다', () => {
    const paidAll = campaigns.map((c) => ({ ...c, paidAmount: c.rate }));
    const t = settlementTotals(paidAll, expenses);
    expect(t).toMatchObject({ paid: 600000, unpaid: 0, unpaidCount: 0, net: 555000 });
  });

  it('없는 협업 건에 귀속된 지출은 건별 지출에서 뺀다', () => {
    const t = settlementTotals(campaigns, [...expenses, expense('ghost', 999)]);
    expect(t.campaignExpenses).toBe(30000);
  });

  it('데이터가 없으면 모두 0', () => {
    expect(settlementTotals([], [])).toMatchObject({ agreed: 0, paid: 0, unpaid: 0, totalExpenses: 0, net: 0 });
  });
});
