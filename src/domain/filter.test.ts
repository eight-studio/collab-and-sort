import { describe, expect, it } from 'vitest';
import { milestonesForStatus, normalizeDraft, type Campaign, type CampaignInput, type Status } from './campaign';
import { EMPTY_FILTER, isFilterActive, matchesFilter, type CampaignFilter } from './filter';

const f = (patch: Partial<CampaignFilter>): CampaignFilter => ({ ...EMPTY_FILTER, ...patch });

function make(input: CampaignInput & { status?: Status }): Campaign {
  const { status = 'planning', ...rest } = input;
  const draft = normalizeDraft(rest);
  draft.milestones = milestonesForStatus(draft.milestones, status);
  return { id: rest.brandName, ...draft, createdAt: '', updatedAt: '' };
}

describe('matchesFilter', () => {
  const a = make({ brandName: 'Alpha 알파', note: '재촬영 요청', status: 'draft' });
  const c = make({ brandName: '감마', status: 'uploaded', milestones: { final: { memo: '자막 수정' } } });

  it('검색어는 브랜드명·비고·일정 메모에서 대소문자 없이 찾는다', () => {
    expect(matchesFilter(a, f({ query: 'alpha' }))).toBe(true);
    expect(matchesFilter(a, f({ query: '재촬영' }))).toBe(true);
    expect(matchesFilter(c, f({ query: '자막' }))).toBe(true);
    expect(matchesFilter(c, f({ query: '알파' }))).toBe(false);
  });

  it('상태 필터는 일정에서 계산된 진행상태로 거른다', () => {
    expect(matchesFilter(a, f({ query: '', status: 'draft' }))).toBe(true);
    expect(matchesFilter(a, f({ query: '', status: 'paid' }))).toBe(false);
  });

  it('검색어와 상태 필터를 함께 쓰면 둘 다 맞아야 한다', () => {
    expect(matchesFilter(a, f({ query: '알파', status: 'draft' }))).toBe(true);
    expect(matchesFilter(a, f({ query: '알파', status: 'uploaded' }))).toBe(false);
  });

  it('빈 필터는 모두 통과시킨다', () => {
    expect(matchesFilter(a, EMPTY_FILTER)).toBe(true);
    expect(isFilterActive(EMPTY_FILTER)).toBe(false);
    expect(isFilterActive(f({ query: '  ' }))).toBe(false);
    expect(isFilterActive(f({ query: '', status: 'paid' }))).toBe(true);
  });

  it('콘텐츠 형식은 협업에 그 형식이 하나라도 있으면 통과', () => {
    const r = make({ brandName: '릴스·롱폼', formats: ['reels', 'longform'] });
    expect(matchesFilter(r, f({ format: 'reels' }))).toBe(true);
    expect(matchesFilter(r, f({ format: 'longform' }))).toBe(true);
    expect(matchesFilter(r, f({ format: 'shorts' }))).toBe(false);
    expect(matchesFilter(a, f({ format: 'reels' }))).toBe(false);
  });

  it('정산 상태는 합의 금액·실입금액으로 계산한 입금 상태로 거른다', () => {
    const unpaid = make({ brandName: '미입금', rate: 100000 });
    const partial = make({ brandName: '부분', rate: 100000, paidAmount: 30000 });
    const paid = make({ brandName: '완료', rate: 100000, paidAmount: 100000 });
    const none = make({ brandName: '미정' });
    expect([unpaid, partial, paid, none].filter((c) => matchesFilter(c, f({ payment: 'partial' })))).toEqual([partial]);
    expect([unpaid, partial, paid, none].filter((c) => matchesFilter(c, f({ payment: 'unpaid' })))).toEqual([unpaid]);
    expect([unpaid, partial, paid, none].filter((c) => matchesFilter(c, f({ payment: 'no_amount' })))).toEqual([none]);
  });

  it('채널·진행상태·정산 상태를 조합하면 모두 맞는 건만 남는다', () => {
    const x = make({ brandName: 'x', formats: ['shorts'], rate: 100000, paidAmount: 100000, status: 'paid' });
    expect(matchesFilter(x, f({ format: 'shorts', status: 'paid', payment: 'paid' }))).toBe(true);
    expect(matchesFilter(x, f({ format: 'shorts', status: 'paid', payment: 'unpaid' }))).toBe(false);
    expect(matchesFilter(x, f({ format: 'reels', status: 'paid', payment: 'paid' }))).toBe(false);
    expect(isFilterActive(f({ format: 'shorts' }))).toBe(true);
    expect(isFilterActive(f({ payment: 'paid' }))).toBe(true);
  });
});
