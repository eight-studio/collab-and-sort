import { statusOf, type Campaign, type ContentFormat, type Status } from './campaign';
import { paymentStatusOf, type PaymentStatus } from './settlement';

/** 대시보드·CSV 내보내기에 함께 쓰는 필터. 각 항목이 null이면 전체 */
export interface CampaignFilter {
  /** 브랜드명·비고·마일스톤 메모에서 찾는다 (대소문자 무시) */
  query: string;
  status: Status | null;
  /** 콘텐츠 형식. 협업에 그 형식이 하나라도 있으면 통과 */
  format: ContentFormat | null;
  /** 정산(입금) 상태: 금액 미정·미입금·부분 입금·입금 완료 */
  payment: PaymentStatus | null;
}

export const EMPTY_FILTER: CampaignFilter = { query: '', status: null, format: null, payment: null };

export function isFilterActive(filter: CampaignFilter): boolean {
  return filter.query.trim() !== '' || filter.status !== null || filter.format !== null || filter.payment !== null;
}

export function matchesFilter(campaign: Campaign, filter: CampaignFilter): boolean {
  if (filter.status !== null && statusOf(campaign) !== filter.status) return false;
  if (filter.format !== null && !campaign.formats.includes(filter.format)) return false;
  if (filter.payment !== null && paymentStatusOf(campaign.rate, campaign.paidAmount) !== filter.payment) return false;
  const q = filter.query.trim().toLowerCase();
  if (q === '') return true;
  const haystack = [campaign.brandName, campaign.note, ...Object.values(campaign.milestones).map((m) => m.memo)]
    .join('\n')
    .toLowerCase();
  return haystack.includes(q);
}
