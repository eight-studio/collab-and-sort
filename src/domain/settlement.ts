import type { Campaign, Expense } from './campaign';

/**
 * 정산 계산.
 * - 합의 금액 = 협업 건의 단가(rate)
 * - 미입금 잔액 = 합의 금액 − 실입금액 (0 아래로 내려가지 않음)
 * - 순수익 = 실입금액 − 지출 (실제로 들어온 돈 기준)
 * - 예상 순수익 = 합의 금액 − 지출 (전액 입금됐을 때 기준)
 * 과세/정산 구분은 기록용이라 계산에 쓰지 않는다.
 */

export const PAYMENT_STATUSES = ['no_amount', 'unpaid', 'partial', 'paid'] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = {
  no_amount: '금액 미정',
  unpaid: '미입금',
  partial: '부분 입금',
  paid: '입금 완료',
};

export interface CampaignSettlement {
  agreed: number;
  paid: number;
  unpaid: number;
  expenses: number;
  net: number;
  expectedNet: number;
  status: PaymentStatus;
}

export interface SettlementTotals {
  agreed: number;
  paid: number;
  unpaid: number;
  /** 협업 건에 귀속된 지출 합계 */
  campaignExpenses: number;
  /** 어느 건에도 귀속되지 않은 일반 운영비 합계 */
  operatingExpenses: number;
  totalExpenses: number;
  /** 실입금 합계 − 전체 지출(건별 + 운영비) */
  net: number;
  /** 미입금 잔액이 남은 협업 건 수 */
  unpaidCount: number;
}

export function paymentStatusOf(agreed: number, paid: number): PaymentStatus {
  if (paid === 0) return agreed === 0 ? 'no_amount' : 'unpaid';
  return paid < agreed ? 'partial' : 'paid';
}

export function sumAmounts(expenses: readonly Pick<Expense, 'amount'>[]): number {
  return expenses.reduce((sum, e) => sum + e.amount, 0);
}

/** 금액만으로 계산 (상세 화면에서 저장 전 입력값으로도 쓴다) */
export function settle(agreed: number, paid: number, expenseTotal: number): CampaignSettlement {
  return {
    agreed,
    paid,
    unpaid: Math.max(agreed - paid, 0),
    expenses: expenseTotal,
    net: paid - expenseTotal,
    expectedNet: agreed - expenseTotal,
    status: paymentStatusOf(agreed, paid),
  };
}

export function campaignSettlement(
  campaign: Pick<Campaign, 'id' | 'rate' | 'paidAmount'>,
  expenses: readonly Expense[],
): CampaignSettlement {
  const own = expenses.filter((e) => e.campaignId === campaign.id);
  return settle(campaign.rate, campaign.paidAmount, sumAmounts(own));
}

export function settlementTotals(campaigns: readonly Campaign[], expenses: readonly Expense[]): SettlementTotals {
  const ids = new Set(campaigns.map((c) => c.id));
  let agreed = 0;
  let paid = 0;
  let unpaid = 0;
  let unpaidCount = 0;
  for (const c of campaigns) {
    const s = settle(c.rate, c.paidAmount, 0);
    agreed += s.agreed;
    paid += s.paid;
    unpaid += s.unpaid;
    if (s.unpaid > 0) unpaidCount += 1;
  }
  const campaignExpenses = sumAmounts(expenses.filter((e) => e.campaignId !== null && ids.has(e.campaignId)));
  const operatingExpenses = sumAmounts(expenses.filter((e) => e.campaignId === null));
  const totalExpenses = campaignExpenses + operatingExpenses;
  return {
    agreed,
    paid,
    unpaid,
    campaignExpenses,
    operatingExpenses,
    totalExpenses,
    net: paid - totalExpenses,
    unpaidCount,
  };
}
