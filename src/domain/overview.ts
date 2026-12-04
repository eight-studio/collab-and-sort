import { MILESTONE_LABELS, uploadDateOf, type Campaign, type MilestoneKey } from './campaign';
import { settle } from './settlement';

/**
 * 앱 첫 화면 요약: 이번 달 수익, 미입금, 이번 주 마감, 마감 임박·입금 지연 하이라이트.
 * 날짜는 모두 'YYYY-MM-DD' 문자열이고, 기준일(today)을 밖에서 받는다.
 */

/** 마감 임박 범위: 오늘부터 D-2까지 (24~48시간 이내) */
export const URGENT_WITHIN_DAYS = 2;

/** 작업 마감으로 보는 일정 (대금 지급은 입금 지연에서 따로 본다) */
const TASK_KEYS = ['planning', 'draft', 'final', 'upload'] as const satisfies readonly MilestoneKey[];

/** 두 날짜 사이 일수 (b − a) */
export function daysBetween(a: string, b: string): number {
  const toDay = (s: string) => {
    const [y, m, d] = s.split('-').map(Number);
    return Date.UTC(y, m - 1, d) / 86_400_000;
  };
  return toDay(b) - toDay(a);
}

export function addDays(date: string, days: number): string {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

/** 기준일이 속한 주(월~일) */
export function weekRange(today: string): { start: string; end: string } {
  const [y, m, d] = today.split('-').map(Number);
  const weekday = new Date(Date.UTC(y, m - 1, d)).getUTCDay(); // 0=일
  const start = addDays(today, -((weekday + 6) % 7));
  return { start, end: addDays(start, 6) };
}

/** D-day 표시: 오늘, 내일, D-2, 3일 지남 */
export function dueLabel(daysLeft: number): string {
  if (daysLeft === 0) return '오늘';
  if (daysLeft === 1) return '내일';
  if (daysLeft > 1) return `D-${daysLeft}`;
  return `${-daysLeft}일 지남`;
}

export interface DueItem {
  campaignId: string;
  brandName: string;
  milestone: MilestoneKey;
  label: string;
  date: string;
  /** 남은 일수. 음수면 지남 */
  daysLeft: number;
}

export interface OverduePayment {
  campaignId: string;
  brandName: string;
  date: string;
  daysOverdue: number;
  unpaid: number;
}

export interface Overview {
  /** 이번 달 업로드 예정 건의 합의 금액 */
  confirmedThisMonth: number;
  confirmedCount: number;
  /** 입금일이 이번 달인 실입금 합계 */
  paidThisMonth: number;
  paidCount: number;
  /** 전체 미입금 잔액 */
  unpaid: number;
  unpaidCount: number;
  /** 이번 주(월~일)에 마감인 끝나지 않은 작업 일정 */
  dueThisWeek: DueItem[];
  /** D-2 이내이거나 이미 지난, 끝나지 않은 작업 일정 */
  urgent: DueItem[];
  /** 대금 지급일이 지났는데 입금이 덜 된 건 */
  overduePayments: OverduePayment[];
}

function openTasks(campaigns: readonly Campaign[], today: string): DueItem[] {
  const items: DueItem[] = [];
  for (const c of campaigns) {
    for (const key of TASK_KEYS) {
      const m = c.milestones[key];
      if (m.done || m.date === null) continue;
      items.push({
        campaignId: c.id,
        brandName: c.brandName,
        milestone: key,
        label: MILESTONE_LABELS[key],
        date: m.date,
        daysLeft: daysBetween(today, m.date),
      });
    }
  }
  return items.sort((a, b) => a.date.localeCompare(b.date) || a.brandName.localeCompare(b.brandName));
}

export function buildOverview(campaigns: readonly Campaign[], today: string): Overview {
  const month = today.slice(0, 7);
  const { start, end } = weekRange(today);

  let confirmedThisMonth = 0;
  let confirmedCount = 0;
  let paidThisMonth = 0;
  let paidCount = 0;
  let unpaid = 0;
  let unpaidCount = 0;
  const overduePayments: OverduePayment[] = [];

  for (const c of campaigns) {
    if (uploadDateOf(c)?.startsWith(month)) {
      confirmedThisMonth += c.rate;
      confirmedCount += 1;
    }
    if (c.paidAt?.startsWith(month) && c.paidAmount > 0) {
      paidThisMonth += c.paidAmount;
      paidCount += 1;
    }
    const s = settle(c.rate, c.paidAmount, 0);
    if (s.unpaid > 0) {
      unpaid += s.unpaid;
      unpaidCount += 1;
    }
    const pay = c.milestones.payment;
    if (pay.date !== null && !pay.done && s.unpaid > 0 && pay.date < today) {
      overduePayments.push({
        campaignId: c.id,
        brandName: c.brandName,
        date: pay.date,
        daysOverdue: daysBetween(pay.date, today),
        unpaid: s.unpaid,
      });
    }
  }

  const tasks = openTasks(campaigns, today);
  return {
    confirmedThisMonth,
    confirmedCount,
    paidThisMonth,
    paidCount,
    unpaid,
    unpaidCount,
    dueThisWeek: tasks.filter((t) => t.date >= start && t.date <= end),
    urgent: tasks.filter((t) => t.daysLeft <= URGENT_WITHIN_DAYS),
    overduePayments: overduePayments.sort((a, b) => a.date.localeCompare(b.date)),
  };
}
