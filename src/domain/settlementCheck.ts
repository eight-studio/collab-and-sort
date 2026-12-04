import type { Campaign, Milestones } from './campaign';
import { daysBetween } from './overview';
import { settle } from './settlement';

/**
 * 정산 확인: 업로드 완료 후 대금 지급(정산)까지 챙겨야 할 협업 건.
 * - 정산 확인 항목은 5단계 일정의 '대금 지급'을 그대로 쓴다.
 * - 업로드가 완료로 바뀔 때 대금 지급일이 비어 있으면 업로드일 기준 다음 달 마지막 날로 채운다.
 * - 입금 처리 시 실입금액이 합의 금액 이상이면 대금 지급을 완료로 체크해 '정산 완료'로 바꾼다.
 */

/** 업로드일 기준 다음 달 마지막 날 */
export function defaultPaymentDate(uploadDate: string): string {
  const [y, m] = uploadDate.split('-').map(Number);
  // m은 1부터 시작: 0-기준 (m + 1)월의 0일 = 다음 달(0-기준 m월)의 마지막 날
  return new Date(Date.UTC(y, m + 1, 0)).toISOString().slice(0, 10);
}

/**
 * 업로드가 미완료 → 완료로 바뀌었고 대금 지급일이 비어 있으면 기본 지급일을 채운다.
 * 업로드 일자도 비어 있으면 완료 처리한 날(today)을 기준으로 한다.
 */
export function fillPaymentDateOnUpload(before: Milestones, after: Milestones, today: string): Milestones {
  const justUploaded = !before.upload.done && after.upload.done;
  if (!justUploaded || after.payment.done || after.payment.date !== null) return after;
  const date = defaultPaymentDate(after.upload.date ?? today);
  return { ...after, payment: { ...after.payment, date } };
}

export type SettlementCheckState = 'due' | 'upcoming' | 'no_date';

export interface SettlementCheck {
  campaignId: string;
  brandName: string;
  /** 대금 지급일 (정산 예정일) */
  date: string | null;
  /** 남은 일수. 음수면 지남, 지급일이 없으면 null */
  daysLeft: number | null;
  agreed: number;
  paid: number;
  unpaid: number;
  /** due: 지급일이 오늘이거나 지났는데 미입금 잔액이 있음 */
  state: SettlementCheckState;
}

/** 업로드는 끝났고 대금 지급은 아직인 건. 지급일 순(미정은 맨 뒤) */
export function buildSettlementChecks(campaigns: readonly Campaign[], today: string): SettlementCheck[] {
  const checks: SettlementCheck[] = [];
  for (const c of campaigns) {
    const { upload, payment } = c.milestones;
    if (!upload.done || payment.done) continue;
    const s = settle(c.rate, c.paidAmount, 0);
    const daysLeft = payment.date === null ? null : daysBetween(today, payment.date);
    let state: SettlementCheckState = 'upcoming';
    if (daysLeft === null) state = 'no_date';
    else if (daysLeft <= 0 && s.unpaid > 0) state = 'due';
    checks.push({
      campaignId: c.id,
      brandName: c.brandName,
      date: payment.date,
      daysLeft,
      agreed: s.agreed,
      paid: s.paid,
      unpaid: s.unpaid,
      state,
    });
  }
  return checks.sort((a, b) => {
    if (a.date === b.date) return a.brandName.localeCompare(b.brandName);
    if (a.date === null) return 1;
    if (b.date === null) return -1;
    return a.date.localeCompare(b.date);
  });
}

export interface PaymentRecord {
  /** 지금까지 받은 실입금액 합계 (원) */
  amount: number;
  /** 입금일 'YYYY-MM-DD' */
  paidAt: string;
}

/**
 * 입금 처리 결과. 실입금액·입금일을 기록하고,
 * 실입금액이 합의 금액 이상이면 대금 지급을 완료로 체크한다(→ 정산 완료).
 * 덜 들어왔으면 부분 입금으로 기록만 하고 정산 확인 목록에 남긴다.
 */
export function recordPayment(
  campaign: Pick<Campaign, 'rate' | 'milestones'>,
  { amount, paidAt }: PaymentRecord,
): Pick<Campaign, 'paidAmount' | 'paidAt' | 'milestones'> {
  const settled = amount >= campaign.rate;
  return {
    paidAmount: amount,
    paidAt,
    milestones: {
      ...campaign.milestones,
      payment: { ...campaign.milestones.payment, done: settled },
    },
  };
}
