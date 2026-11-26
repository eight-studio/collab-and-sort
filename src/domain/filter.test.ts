import { describe, expect, it } from 'vitest';
import { milestonesForStatus, normalizeDraft, type Campaign, type CampaignInput, type Status } from './campaign';
import { EMPTY_FILTER, isFilterActive, matchesFilter } from './filter';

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
    expect(matchesFilter(a, { query: 'alpha', status: null })).toBe(true);
    expect(matchesFilter(a, { query: '재촬영', status: null })).toBe(true);
    expect(matchesFilter(c, { query: '자막', status: null })).toBe(true);
    expect(matchesFilter(c, { query: '알파', status: null })).toBe(false);
  });

  it('상태 필터는 일정에서 계산된 진행상태로 거른다', () => {
    expect(matchesFilter(a, { query: '', status: 'draft' })).toBe(true);
    expect(matchesFilter(a, { query: '', status: 'paid' })).toBe(false);
  });

  it('검색어와 상태 필터를 함께 쓰면 둘 다 맞아야 한다', () => {
    expect(matchesFilter(a, { query: '알파', status: 'draft' })).toBe(true);
    expect(matchesFilter(a, { query: '알파', status: 'uploaded' })).toBe(false);
  });

  it('빈 필터는 모두 통과시킨다', () => {
    expect(matchesFilter(a, EMPTY_FILTER)).toBe(true);
    expect(isFilterActive(EMPTY_FILTER)).toBe(false);
    expect(isFilterActive({ query: '  ', status: null })).toBe(false);
    expect(isFilterActive({ query: '', status: 'paid' })).toBe(true);
  });
});
