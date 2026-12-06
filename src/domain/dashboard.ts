import { statusOf, uploadDateOf, type Campaign } from './campaign';
import { matchesFilter, type CampaignFilter } from './filter';

export const DASHBOARD_SECTIONS = ['active', 'paid'] as const;
export type DashboardSection = (typeof DASHBOARD_SECTIONS)[number];

export const DASHBOARD_SECTION_LABELS: Record<DashboardSection, string> = {
  active: '진행 중',
  paid: '지급 완료',
};

export interface MonthGroup {
  /** 'YYYY-MM', 업로드 예정일이 없으면 'none' */
  key: string;
  label: string;
  campaigns: Campaign[];
  count: number;
  rateSum: number;
}

export interface SectionView {
  section: DashboardSection;
  label: string;
  groups: MonthGroup[];
  count: number;
}

export const NO_DATE_KEY = 'none';

export function sectionOf(campaign: Campaign): DashboardSection {
  return statusOf(campaign) === 'paid' ? 'paid' : 'active';
}

export function monthKeyOf(date: string | null): string {
  return date === null ? NO_DATE_KEY : date.slice(0, 7);
}

/** 'YYYY-MM' → 'YYYY년 M월' */
export function monthLabel(key: string): string {
  if (key === NO_DATE_KEY) return '업로드일 미정';
  const [y, m] = key.split('-');
  return `${y}년 ${Number(m)}월`;
}

/**
 * 업로드 예정일 기준 월별 그룹.
 * 진행 중 섹션은 가까운 달부터(오름차순), 지급 완료 섹션은 최근 달부터(내림차순).
 * 날짜 미정 그룹은 항상 맨 뒤.
 */
export function groupByMonth(campaigns: Campaign[], order: 'asc' | 'desc'): MonthGroup[] {
  const byKey = new Map<string, Campaign[]>();
  for (const c of campaigns) {
    const key = monthKeyOf(uploadDateOf(c));
    byKey.set(key, [...(byKey.get(key) ?? []), c]);
  }
  const dir = order === 'asc' ? 1 : -1;
  const keys = [...byKey.keys()].sort((a, b) => {
    if (a === NO_DATE_KEY) return 1;
    if (b === NO_DATE_KEY) return -1;
    return a.localeCompare(b) * dir;
  });
  return keys.map((key) => {
    const items = [...byKey.get(key)!].sort((a, b) => {
      const da = uploadDateOf(a) ?? '';
      const db = uploadDateOf(b) ?? '';
      return da.localeCompare(db) * dir || a.createdAt.localeCompare(b.createdAt);
    });
    return {
      key,
      label: monthLabel(key),
      campaigns: items,
      count: items.length,
      rateSum: items.reduce((sum, c) => sum + c.rate, 0),
    };
  });
}

export function buildDashboard(campaigns: Campaign[], filter: CampaignFilter): SectionView[] {
  const visible = campaigns.filter((c) => matchesFilter(c, filter));
  return DASHBOARD_SECTIONS.map((section) => {
    const items = visible.filter((c) => sectionOf(c) === section);
    return {
      section,
      label: DASHBOARD_SECTION_LABELS[section],
      groups: groupByMonth(items, section === 'active' ? 'asc' : 'desc'),
      count: items.length,
    };
  });
}
