import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ValidationError } from '../domain/campaign';
import { buildSampleCampaigns } from '../data/sampleData';
import { CampaignStore, CORRUPT_BACKUP_KEY, MemoryStorage, NotFoundError, STORAGE_KEY } from './campaignStore';

let storage: MemoryStorage;
let store: CampaignStore;

function newStore(): CampaignStore {
  let tick = 0;
  let id = 0;
  return new CampaignStore(storage, {
    now: () => new Date(Date.UTC(2026, 10, 27, 0, 0, tick++)).toISOString(),
    newId: () => `id-${++id}`,
  });
}

beforeEach(() => {
  storage = new MemoryStorage();
  store = newStore();
});

describe('샘플 데이터', () => {
  it('플레이스홀더 브랜드명만 쓰고, 오늘 기준으로 날짜를 만든다', () => {
    const samples = buildSampleCampaigns(new Date(2026, 10, 27));
    expect(samples.length).toBeGreaterThanOrEqual(3);
    for (const s of samples) expect(s.brandName).toMatch(/^샘플 브랜드 [A-Z]$/);
    expect(samples[0].milestones?.upload?.date).toBe('2026-12-06');
  });
});

describe('협업 건 CRUD', () => {
  it('생성·조회·수정·삭제가 동작하고 localStorage에 바로 저장된다', () => {
    const created = store.createCampaign({ brandName: '테스트 브랜드', rate: 1000 });
    expect(store.getCampaign(created.id)).toEqual(created);
    expect(JSON.parse(storage.getItem(STORAGE_KEY)!).campaigns).toHaveLength(1);

    const updated = store.updateCampaign(created.id, {
      brandName: '테스트 브랜드',
      rate: 2000,
      milestones: { upload: { date: '2026-12-10', done: false, memo: '' } },
    });
    expect(updated).toMatchObject({ id: created.id, rate: 2000, createdAt: created.createdAt });
    expect(updated.milestones.upload.date).toBe('2026-12-10');
    expect(updated.updatedAt > created.updatedAt).toBe(true);

    store.deleteCampaign(created.id);
    expect(store.listCampaigns()).toEqual([]);
    expect(JSON.parse(storage.getItem(STORAGE_KEY)!).campaigns).toEqual([]);
  });

  it('잘못된 값은 저장하지 않는다', () => {
    const c = store.createCampaign({ brandName: '테스트 브랜드' });
    expect(() => store.updateCampaign(c.id, { brandName: '' })).toThrow(ValidationError);
    expect(store.getCampaign(c.id)).toEqual(c);
  });

  it('없는 건을 수정·삭제하면 NotFoundError', () => {
    expect(() => store.updateCampaign('nope', { brandName: 'x' })).toThrow(NotFoundError);
    expect(() => store.deleteCampaign('nope')).toThrow(NotFoundError);
  });

  it('협업 건을 지우면 귀속된 지출만 함께 지워지고 운영비는 남는다', () => {
    const c = store.createCampaign({ brandName: '테스트 브랜드' });
    store.createExpense({ campaignId: c.id, amount: 100, spentAt: '2026-11-01' });
    store.createExpense({ campaignId: null, amount: 200, spentAt: '2026-11-02' });
    store.deleteCampaign(c.id);
    expect(store.listExpenses().map((e) => e.amount)).toEqual([200]);
  });

  it('없는 협업 건에는 지출을 귀속할 수 없다', () => {
    expect(() => store.createExpense({ campaignId: 'nope', amount: 1, spentAt: '2026-11-01' })).toThrow(
      ValidationError,
    );
  });
});

describe('구독', () => {
  it('변경할 때마다 알리고, 상태 객체를 새로 만든다', () => {
    const listener = vi.fn();
    store.subscribe(listener);
    const before = store.getState();
    store.createCampaign({ brandName: '테스트 브랜드' });
    expect(listener).toHaveBeenCalledTimes(1);
    expect(store.getState()).not.toBe(before);
  });
});

describe('영속성·초기화', () => {
  it('새로 열어도 데이터가 남아 있다', () => {
    store.replaceAll(buildSampleCampaigns());
    const reopened = newStore();
    expect(reopened.listCampaigns().map((c) => c.brandName)).toEqual(store.listCampaigns().map((c) => c.brandName));
  });

  it('reset은 모든 데이터를 지운다', () => {
    store.replaceAll(buildSampleCampaigns());
    store.reset();
    expect(store.listCampaigns()).toEqual([]);
    expect(newStore().listCampaigns()).toEqual([]);
  });

  it('깨진 데이터는 백업 키로 옮기고 빈 상태로 시작한다', () => {
    storage.setItem(STORAGE_KEY, '{not json');
    const recovered = newStore();
    expect(recovered.recoveredFromCorruption).toBe(true);
    expect(recovered.listCampaigns()).toEqual([]);
    expect(storage.getItem(CORRUPT_BACKUP_KEY)).toBe('{not json');
    expect(storage.getItem(STORAGE_KEY)).toBeNull();
  });
});
