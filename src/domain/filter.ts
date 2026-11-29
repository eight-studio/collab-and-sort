import { statusOf, type Campaign, type Status } from './campaign';

export interface CampaignFilter {
  /** 브랜드명·비고·마일스톤 메모에서 찾는다 (대소문자 무시) */
  query: string;
  /** null이면 전체 */
  status: Status | null;
}

export const EMPTY_FILTER: CampaignFilter = { query: '', status: null };

export function isFilterActive(filter: CampaignFilter): boolean {
  return filter.query.trim() !== '' || filter.status !== null;
}

export function matchesFilter(campaign: Campaign, filter: CampaignFilter): boolean {
  if (filter.status !== null && statusOf(campaign) !== filter.status) return false;
  const q = filter.query.trim().toLowerCase();
  if (q === '') return true;
  const haystack = [campaign.brandName, campaign.note, ...Object.values(campaign.milestones).map((m) => m.memo)]
    .join('\n')
    .toLowerCase();
  return haystack.includes(q);
}
