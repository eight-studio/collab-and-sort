import { describe, expect, it } from 'vitest';
import { milestonesForStatus, normalizeDraft, type Campaign, type CampaignInput, type Status } from './campaign';
import { buildDashboard, groupByMonth, monthLabel } from './dashboard';
import { EMPTY_FILTER } from './filter';

let seq = 0;
function make(input: Partial<CampaignInput> & { upload?: string | null; status?: Status }): Campaign {
  const { upload = null, status = 'planning', ...rest } = input;
  const draft = normalizeDraft({ brandName: `브랜드 ${++seq}`, ...rest });
  draft.milestones = milestonesForStatus(draft.milestones, status);
  draft.milestones.upload.date = upload;
  const ts = `2026-01-01T00:00:${String(seq).padStart(2, '0')}.000Z`;
  return { id: `id-${seq}`, ...draft, createdAt: ts, updatedAt: ts };
}

describe('monthLabel', () => {
  it('YYYY년 M월 형식으로 쓴다', () => {
    expect(monthLabel('2026-03')).toBe('2026년 3월');
    expect(monthLabel('2026-12')).toBe('2026년 12월');
    expect(monthLabel('none')).toBe('업로드일 미정');
  });
});

describe('groupByMonth', () => {
  const items = [
    make({ upload: '2026-12-20', rate: 100 }),
    make({ upload: null, rate: 50 }),
    make({ upload: '2026-11-05', rate: 300 }),
    make({ upload: '2026-12-01', rate: 200 }),
  ];

  it('업로드 예정일 월별로 묶고 개수·단가 합계를 집계한다', () => {
    const groups = groupByMonth(items, 'asc');
    expect(groups.map((g) => [g.label, g.count, g.rateSum])).toEqual([
      ['2026년 11월', 1, 300],
      ['2026년 12월', 2, 300],
      ['업로드일 미정', 1, 50],
    ]);
    expect(groups[1].campaigns.map((c) => c.milestones.upload.date)).toEqual(['2026-12-01', '2026-12-20']);
  });

  it('내림차순이면 최근 달부터, 날짜 미정은 여전히 맨 뒤', () => {
    expect(groupByMonth(items, 'desc').map((g) => g.key)).toEqual(['2026-12', '2026-11', 'none']);
  });
});

describe('섹션', () => {
  const a = make({ brandName: '알파', status: 'draft', upload: '2026-12-01' });
  const b = make({ brandName: '베타', status: 'paid', upload: '2026-10-01' });
  const c = make({ brandName: '감마', status: 'uploaded', upload: '2026-11-01' });

  it('정산 완료 건은 정산 완료 섹션, 나머지는 진행 중 섹션에 들어간다', () => {
    const [active, paid] = buildDashboard([a, b, c], EMPTY_FILTER);
    expect(active.label).toBe('진행 중');
    expect(active.groups.flatMap((g) => g.campaigns.map((x) => x.brandName))).toEqual(['감마', '알파']);
    expect(paid.label).toBe('정산 완료');
    expect(paid.groups.flatMap((g) => g.campaigns.map((x) => x.brandName))).toEqual(['베타']);
  });
});
