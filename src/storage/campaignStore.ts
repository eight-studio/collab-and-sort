import {
  normalizeDraft,
  validateExpense,
  ValidationError,
  type Campaign,
  type CampaignInput,
  type Expense,
  type ExpenseInput,
} from '../domain/campaign';

/** localStorage와 같은 모양. 테스트에서는 메모리 구현을 넣는다 */
export type StorageLike = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

export const STORAGE_KEY = 'collab-and-sort:data';
/** 저장된 JSON을 읽지 못했을 때 원본을 옮겨 두는 키 */
export const CORRUPT_BACKUP_KEY = 'collab-and-sort:data:corrupt-backup';
export const SCHEMA_VERSION = 3;

export interface StoreState {
  campaigns: Campaign[];
  expenses: Expense[];
}

interface PersistedData extends StoreState {
  version: number;
}

/** 샘플 데이터처럼 협업 건과 지출을 함께 넣을 때 쓰는 입력. campaignIndex는 campaigns 배열 위치, null이면 운영비 */
export type SeedExpenseInput = Omit<ExpenseInput, 'campaignId'> & { campaignIndex: number | null };

export interface StoreOptions {
  now?: () => string;
  newId?: () => string;
}

export class NotFoundError extends Error {
  constructor(kind: string, id: string) {
    super(`${kind}을(를) 찾을 수 없습니다: ${id}`);
    this.name = 'NotFoundError';
  }
}

const EMPTY_STATE: StoreState = { campaigns: [], expenses: [] };

/**
 * 협업 건·지출 저장소 (브라우저 localStorage).
 * 모든 변경은 즉시 저장되고, 구독자에게 새 상태를 알린다.
 * 상태 객체는 바뀔 때마다 새로 만들어지므로 React의 useSyncExternalStore와 함께 쓸 수 있다.
 */
export class CampaignStore {
  private state: StoreState;
  private readonly listeners = new Set<() => void>();
  private readonly now: () => string;
  private readonly newId: () => string;
  /** 처음 읽을 때 저장 데이터가 깨져 있어서 비운 채로 시작했는지 */
  readonly recoveredFromCorruption: boolean;

  constructor(
    private readonly storage: StorageLike,
    options: StoreOptions = {},
  ) {
    this.now = options.now ?? (() => new Date().toISOString());
    this.newId = options.newId ?? (() => crypto.randomUUID());
    const { state, corrupted } = this.load();
    this.state = state;
    this.recoveredFromCorruption = corrupted;
  }

  // ---------- 구독 ----------

  getState = (): StoreState => this.state;

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  // ---------- 협업 건 ----------

  listCampaigns(): Campaign[] {
    return this.state.campaigns;
  }

  getCampaign(id: string): Campaign | undefined {
    return this.state.campaigns.find((c) => c.id === id);
  }

  createCampaign(input: CampaignInput): Campaign {
    const now = this.now();
    const campaign: Campaign = { id: this.newId(), ...normalizeDraft(input), createdAt: now, updatedAt: now };
    this.commit({ ...this.state, campaigns: [...this.state.campaigns, campaign] });
    return campaign;
  }

  /** 입력값 전체로 덮어쓴다 (상세 화면 저장) */
  updateCampaign(id: string, input: CampaignInput): Campaign {
    const current = this.getCampaign(id);
    if (!current) throw new NotFoundError('협업 건', id);
    const next: Campaign = { ...current, ...normalizeDraft(input), updatedAt: this.now() };
    this.commit({ ...this.state, campaigns: this.state.campaigns.map((c) => (c.id === id ? next : c)) });
    return next;
  }

  /** 협업 건을 지우면 그 건에 귀속된 지출도 함께 지운다 */
  deleteCampaign(id: string): void {
    if (!this.getCampaign(id)) throw new NotFoundError('협업 건', id);
    this.commit({
      campaigns: this.state.campaigns.filter((c) => c.id !== id),
      expenses: this.state.expenses.filter((e) => e.campaignId !== id),
    });
  }

  // ---------- 지출 ----------

  listExpenses(): Expense[] {
    return this.state.expenses;
  }

  /** campaignId가 null이면 일반 운영비 */
  listExpensesByCampaign(campaignId: string | null): Expense[] {
    return this.state.expenses.filter((e) => e.campaignId === campaignId);
  }

  createExpense(input: ExpenseInput): Expense {
    validateExpense(input);
    this.assertCampaignExists(input.campaignId ?? null);
    const now = this.now();
    const expense: Expense = {
      id: this.newId(),
      campaignId: input.campaignId ?? null,
      category: input.category ?? 'other',
      amount: input.amount,
      spentAt: input.spentAt,
      memo: (input.memo ?? '').trim(),
      createdAt: now,
      updatedAt: now,
    };
    this.commit({ ...this.state, expenses: [...this.state.expenses, expense] });
    return expense;
  }

  deleteExpense(id: string): void {
    if (!this.state.expenses.some((e) => e.id === id)) throw new NotFoundError('지출', id);
    this.commit({ ...this.state, expenses: this.state.expenses.filter((e) => e.id !== id) });
  }

  // ---------- 초기화·가져오기 ----------

  /** 모든 데이터를 지우고 빈 상태로 되돌린다 */
  reset(): void {
    this.commit(EMPTY_STATE);
  }

  /** 상태 전체를 바꾼다 (샘플 데이터 넣기 등). 각 항목을 다시 검증한다 */
  replaceAll(inputs: CampaignInput[], expenseInputs: SeedExpenseInput[] = []): Campaign[] {
    const now = this.now();
    const campaigns = inputs.map((input) => ({ id: this.newId(), ...normalizeDraft(input), createdAt: now, updatedAt: now }));
    const expenses = expenseInputs.map(({ campaignIndex, ...input }): Expense => {
      validateExpense(input);
      if (campaignIndex !== null && !campaigns[campaignIndex]) {
        throw new ValidationError(`campaignIndex: 존재하지 않는 협업 건 위치입니다 (${campaignIndex})`);
      }
      return {
        id: this.newId(),
        campaignId: campaignIndex === null ? null : campaigns[campaignIndex].id,
        category: input.category ?? 'other',
        amount: input.amount,
        spentAt: input.spentAt,
        memo: (input.memo ?? '').trim(),
        createdAt: now,
        updatedAt: now,
      };
    });
    this.commit({ campaigns, expenses });
    return campaigns;
  }

  // ---------- 내부 ----------

  private assertCampaignExists(campaignId: string | null): void {
    if (campaignId !== null && !this.getCampaign(campaignId)) {
      throw new ValidationError(`campaignId: 존재하지 않는 협업 건입니다 (${campaignId})`);
    }
  }

  private commit(next: StoreState): void {
    const data: PersistedData = { version: SCHEMA_VERSION, ...next };
    this.storage.setItem(STORAGE_KEY, JSON.stringify(data));
    this.state = next;
    this.listeners.forEach((l) => l());
  }

  private load(): { state: StoreState; corrupted: boolean } {
    const raw = this.storage.getItem(STORAGE_KEY);
    if (raw === null) return { state: EMPTY_STATE, corrupted: false };
    try {
      const data = migrate(JSON.parse(raw) as Partial<PersistedData>);
      return { state: { campaigns: data.campaigns, expenses: data.expenses }, corrupted: false };
    } catch {
      // 읽을 수 없는 데이터는 지우지 않고 따로 옮겨 둔 뒤 빈 상태로 시작한다
      this.storage.setItem(CORRUPT_BACKUP_KEY, raw);
      this.storage.removeItem(STORAGE_KEY);
      return { state: EMPTY_STATE, corrupted: true };
    }
  }
}

/**
 * 이전 버전 저장 데이터를 현재 형식으로 바꾼다. 모르는 형식이면 예외.
 * - v1 → v2: 협업 건에 과세/정산 구분(taxType) 추가, 기본값 '미지정'
 * - v2 → v3: 협업 건에 콘텐츠 형식(formats) 추가, 기본값 빈 목록
 */
export function migrate(data: Partial<PersistedData>): PersistedData {
  if (!Array.isArray(data.campaigns) || !Array.isArray(data.expenses)) throw new Error('unknown format');
  let { version } = data;
  let campaigns = data.campaigns;
  if (version === 1) {
    campaigns = campaigns.map((c) => ({ ...c, taxType: c.taxType ?? 'unspecified' }));
    version = 2;
  }
  if (version === 2) {
    campaigns = campaigns.map((c) => ({ ...c, formats: c.formats ?? [] }));
    version = 3;
  }
  if (version !== SCHEMA_VERSION) throw new Error('unknown version');
  return { version, campaigns, expenses: data.expenses };
}

/** 테스트·서버 렌더링용 메모리 저장소 */
export class MemoryStorage implements StorageLike {
  private readonly map = new Map<string, string>();
  getItem(key: string): string | null {
    return this.map.get(key) ?? null;
  }
  setItem(key: string, value: string): void {
    this.map.set(key, value);
  }
  removeItem(key: string): void {
    this.map.delete(key);
  }
}
