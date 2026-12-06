import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ValidationError } from '../domain/campaign';
import { buildSampleCampaigns, buildSampleExpenses } from '../data/sampleData';
import {
  CampaignStore,
  CORRUPT_BACKUP_KEY,
  MemoryStorage,
  NotFoundError,
  SCHEMA_VERSION,
  STORAGE_KEY,
} from './campaignStore';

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

describe('지출 (#4)', () => {
  it('협업 건별·운영비별로 나눠 조회한다', () => {
    const a = store.createCampaign({ brandName: '테스트 A' });
    const b = store.createCampaign({ brandName: '테스트 B' });
    store.createExpense({ campaignId: a.id, amount: 100, spentAt: '2026-11-01' });
    store.createExpense({ campaignId: b.id, amount: 200, spentAt: '2026-11-01' });
    store.createExpense({ campaignId: null, amount: 300, spentAt: '2026-11-01' });
    expect(store.listExpensesByCampaign(a.id).map((e) => e.amount)).toEqual([100]);
    expect(store.listExpensesByCampaign(null).map((e) => e.amount)).toEqual([300]);
  });

  it('입금액·입금일·과세 구분을 저장하고 다시 열어도 유지된다', () => {
    const c = store.createCampaign({ brandName: '테스트', rate: 500000 });
    store.updateCampaign(c.id, {
      brandName: '테스트',
      rate: 500000,
      paidAmount: 200000,
      paidAt: '2026-11-20',
      taxType: 'withholding',
    });
    expect(newStore().getCampaign(c.id)).toMatchObject({
      paidAmount: 200000,
      paidAt: '2026-11-20',
      taxType: 'withholding',
    });
  });

  it('샘플 데이터는 지출을 해당 협업 건과 운영비에 나눠 넣는다', () => {
    const campaigns = store.replaceAll(buildSampleCampaigns(), buildSampleExpenses());
    expect(store.listExpenses()).toHaveLength(buildSampleExpenses().length);
    expect(store.listExpensesByCampaign(campaigns[0].id)).toHaveLength(1);
    expect(store.listExpensesByCampaign(null)).toHaveLength(1);
  });

  it('샘플 지출의 협업 건 위치가 잘못되면 아무것도 바꾸지 않는다', () => {
    store.createCampaign({ brandName: '기존' });
    expect(() =>
      store.replaceAll([{ brandName: 'x' }], [{ campaignIndex: 5, amount: 1, spentAt: '2026-11-01' }]),
    ).toThrow(ValidationError);
    expect(store.listCampaigns().map((c) => c.brandName)).toEqual(['기존']);
  });
});

describe('저장 데이터 이전 (v1 → v2 → v3)', () => {
  it('과세 구분이 없던 v1 데이터를 미지정으로 채워 읽는다', () => {
    const v1Campaign = {
      id: 'old-1',
      brandName: '이전 데이터',
      rate: 1000,
      secondaryUsage: false,
      platforms: [],
      note: '',
      milestones: buildSampleCampaigns()[3].milestones,
      paidAmount: 0,
      paidAt: null,
      createdAt: '2026-11-01T00:00:00.000Z',
      updatedAt: '2026-11-01T00:00:00.000Z',
    };
    storage.setItem(STORAGE_KEY, JSON.stringify({ version: 1, campaigns: [v1Campaign], expenses: [] }));
    const migrated = newStore();
    expect(migrated.recoveredFromCorruption).toBe(false);
    expect(migrated.getCampaign('old-1')).toMatchObject({ brandName: '이전 데이터', taxType: 'unspecified', formats: [] });

    // 다음 저장부터는 현재 버전으로 기록된다
    migrated.createCampaign({ brandName: '새 데이터' });
    expect(JSON.parse(storage.getItem(STORAGE_KEY)!).version).toBe(SCHEMA_VERSION);
  });

  it('콘텐츠 형식이 없던 v2 데이터를 빈 목록으로 채워 읽는다', () => {
    const v2Campaign = {
      id: 'old-2',
      brandName: 'v2 데이터',
      rate: 1000,
      taxType: 'withholding',
      secondaryUsage: false,
      platforms: ['youtube'],
      note: '',
      milestones: buildSampleCampaigns()[3].milestones,
      paidAmount: 0,
      paidAt: null,
      createdAt: '2026-12-01T00:00:00.000Z',
      updatedAt: '2026-12-01T00:00:00.000Z',
    };
    storage.setItem(STORAGE_KEY, JSON.stringify({ version: 2, campaigns: [v2Campaign], expenses: [] }));
    const migrated = newStore();
    expect(migrated.recoveredFromCorruption).toBe(false);
    expect(migrated.getCampaign('old-2')).toMatchObject({ taxType: 'withholding', platforms: ['youtube'], formats: [] });
  });

  it('모르는 버전은 깨진 데이터로 보고 백업한다', () => {
    storage.setItem(STORAGE_KEY, JSON.stringify({ version: 99, campaigns: [], expenses: [] }));
    const s = newStore();
    expect(s.recoveredFromCorruption).toBe(true);
    expect(storage.getItem(CORRUPT_BACKUP_KEY)).toContain('"version":99');
  });
});
