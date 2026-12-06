/**
 * 협업 건(Campaign)·지출(Expense) 데이터 모델과 상태 상수.
 *
 * - 금액은 모두 원 단위 정수(number)로 저장한다.
 * - 날짜는 'YYYY-MM-DD' 문자열로 저장한다. 미정이면 null.
 * - 진행상태는 5단계 핵심 일정(마일스톤)의 완료 여부에서 계산한다.
 *   상태를 직접 바꾸면 마일스톤 완료 여부가 그에 맞게 바뀐다(양방향 동기화).
 */

/** 진행상태 (순서가 곧 진행 순서) */
export const STATUSES = ['planning', 'draft', 'final', 'upload_waiting', 'uploaded', 'paid'] as const;
export type Status = (typeof STATUSES)[number];

export const STATUS_LABELS: Record<Status, string> = {
  planning: '기획안 작성',
  draft: '초안 제작',
  final: '최종본 제작',
  upload_waiting: '업로드 대기',
  uploaded: '업로드 완료',
  paid: '정산 완료',
};

export const PLATFORMS = ['instagram', 'youtube', 'tiktok'] as const;
export type Platform = (typeof PLATFORMS)[number];

export const PLATFORM_LABELS: Record<Platform, string> = {
  instagram: '인스타',
  youtube: '유튜브',
  tiktok: '틱톡',
};

/** 콘텐츠 형식 (채널별 결과물). 한 협업에 여러 개일 수 있다 */
export const CONTENT_FORMATS = ['reels', 'shorts', 'tiktok', 'feed', 'longform'] as const;
export type ContentFormat = (typeof CONTENT_FORMATS)[number];

export const CONTENT_FORMAT_LABELS: Record<ContentFormat, string> = {
  reels: '릴스',
  shorts: '쇼츠',
  tiktok: '틱톡',
  feed: '피드',
  longform: '롱폼',
};

/** 과세/정산 구분. 기록용 라벨이며 금액 계산에는 쓰지 않는다 */
export const TAX_TYPES = ['unspecified', 'tax_invoice', 'withholding', 'other'] as const;
export type TaxType = (typeof TAX_TYPES)[number];

export const TAX_TYPE_LABELS: Record<TaxType, string> = {
  unspecified: '미지정',
  tax_invoice: '세금계산서 발행',
  withholding: '3.3% 원천징수',
  other: '기타',
};

/** 5단계 핵심 일정 */
export const MILESTONE_KEYS = ['planning', 'draft', 'final', 'upload', 'payment'] as const;
export type MilestoneKey = (typeof MILESTONE_KEYS)[number];

export const MILESTONE_LABELS: Record<MilestoneKey, string> = {
  planning: '기획안 작성',
  draft: '초안 제작',
  final: '최종본 제작',
  upload: '업로드 일자',
  payment: '대금 지급',
};

export interface Milestone {
  date: string | null;
  done: boolean;
  memo: string;
}

export type Milestones = Record<MilestoneKey, Milestone>;

export interface Campaign {
  id: string;
  brandName: string;
  /** 단가 = 합의 금액 */
  rate: number;
  taxType: TaxType;
  secondaryUsage: boolean;
  platforms: Platform[];
  formats: ContentFormat[];
  note: string;
  milestones: Milestones;
  /** 실제 입금액·입금일 */
  paidAmount: number;
  paidAt: string | null;
  createdAt: string;
  updatedAt: string;
}

/** 화면 입력값: id·메타 정보 제외. milestones는 일부만 줘도 된다 */
export type CampaignDraft = Omit<Campaign, 'id' | 'createdAt' | 'updatedAt' | 'milestones'> & {
  milestones: Milestones;
};

export type CampaignInput = Partial<Omit<CampaignDraft, 'milestones'>> & {
  brandName: string;
  milestones?: Partial<Record<MilestoneKey, Partial<Milestone>>>;
};

export const EXPENSE_CATEGORIES = ['props', 'product', 'rental', 'outsourcing', 'other'] as const;
export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number];

export const EXPENSE_CATEGORY_LABELS: Record<ExpenseCategory, string> = {
  props: '촬영 소품',
  product: '제품 구매',
  rental: '스튜디오/장비 대여',
  outsourcing: '외주 편집',
  other: '기타',
};

/** 지출. campaignId가 null이면 일반 운영비 */
export interface Expense {
  id: string;
  campaignId: string | null;
  category: ExpenseCategory;
  amount: number;
  spentAt: string;
  memo: string;
  createdAt: string;
  updatedAt: string;
}

export type ExpenseInput = Partial<Omit<Expense, 'id' | 'createdAt' | 'updatedAt'>> & {
  amount: number;
  spentAt: string;
};

export class ValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ValidationError';
  }
}

// ---------- 진행상태 ↔ 마일스톤 동기화 ----------

/**
 * 진행상태 = 아직 끝나지 않은 첫 마일스톤에 해당하는 단계.
 * 기획안·초안·최종본이 끝나면 '업로드 대기', 업로드가 끝나면 '업로드 완료',
 * 대금 지급까지 끝나면 '정산 완료'.
 */
export function deriveStatus(milestones: Milestones): Status {
  const firstOpen = MILESTONE_KEYS.findIndex((key) => !milestones[key].done);
  if (firstOpen === -1) return 'paid';
  return STATUSES[firstOpen];
}

/** 상태를 직접 고르면, 그 상태 이전 마일스톤은 완료·이후는 미완료로 맞춘다 */
export function milestonesForStatus(milestones: Milestones, status: Status): Milestones {
  const doneCount = STATUSES.indexOf(status);
  const next = { ...milestones };
  MILESTONE_KEYS.forEach((key, i) => {
    next[key] = { ...milestones[key], done: i < doneCount };
  });
  return next;
}

export function statusOf(campaign: Pick<Campaign, 'milestones'>): Status {
  return deriveStatus(campaign.milestones);
}

/** 리스트의 '업로드 예정일' */
export function uploadDateOf(campaign: Pick<Campaign, 'milestones'>): string | null {
  return campaign.milestones.upload.date;
}

/** 리스트의 '대금 지급일' */
export function paymentDateOf(campaign: Pick<Campaign, 'milestones'>): string | null {
  return campaign.milestones.payment.date;
}

// ---------- 생성·검증 ----------

export function emptyMilestones(): Milestones {
  return Object.fromEntries(MILESTONE_KEYS.map((key) => [key, { date: null, done: false, memo: '' }])) as Milestones;
}

export function emptyDraft(): CampaignDraft {
  return {
    brandName: '',
    rate: 0,
    taxType: 'unspecified',
    secondaryUsage: false,
    platforms: [],
    formats: [],
    note: '',
    milestones: emptyMilestones(),
    paidAmount: 0,
    paidAt: null,
  };
}

export function toDraft(campaign: Campaign): CampaignDraft {
  const { id: _id, createdAt: _c, updatedAt: _u, ...draft } = campaign;
  return structuredClone(draft);
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function isValidDate(value: string): boolean {
  if (!DATE_RE.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
}

function checkDate(field: string, value: string | null): void {
  if (value !== null && !isValidDate(value)) {
    throw new ValidationError(`${field}: 날짜 형식이 올바르지 않습니다 (${value})`);
  }
}

function checkAmount(field: string, value: number): void {
  if (!Number.isInteger(value) || value < 0) throw new ValidationError(`${field}: 0 이상의 정수(원)여야 합니다`);
}

/** 입력값을 정규화(기본값 채우기·공백 제거)하고 검증한다 */
export function normalizeDraft(input: CampaignInput): CampaignDraft {
  const milestones = emptyMilestones();
  for (const key of MILESTONE_KEYS) {
    const given = input.milestones?.[key];
    milestones[key] = {
      date: given?.date ?? null,
      done: given?.done ?? false,
      memo: (given?.memo ?? '').trim(),
    };
  }
  const draft: CampaignDraft = {
    brandName: input.brandName.trim(),
    rate: input.rate ?? 0,
    taxType: input.taxType ?? 'unspecified',
    secondaryUsage: input.secondaryUsage ?? false,
    platforms: PLATFORMS.filter((p) => input.platforms?.includes(p)),
    formats: CONTENT_FORMATS.filter((f) => input.formats?.includes(f)),
    note: (input.note ?? '').trim(),
    milestones,
    paidAmount: input.paidAmount ?? 0,
    paidAt: input.paidAt ?? null,
  };
  validateDraft(draft, input.platforms, input.formats);
  return draft;
}

function validateDraft(draft: CampaignDraft, rawPlatforms?: readonly string[], rawFormats?: readonly string[]): void {
  if (draft.brandName === '') throw new ValidationError('brandName: 브랜드명을 입력해 주세요');
  const unknown = rawPlatforms?.find((p) => !PLATFORMS.includes(p as Platform));
  if (unknown !== undefined) throw new ValidationError(`platforms: 허용되지 않는 값입니다 (${unknown})`);
  const unknownFormat = rawFormats?.find((f) => !CONTENT_FORMATS.includes(f as ContentFormat));
  if (unknownFormat !== undefined) throw new ValidationError(`formats: 허용되지 않는 값입니다 (${unknownFormat})`);
  if (!TAX_TYPES.includes(draft.taxType)) throw new ValidationError(`taxType: 허용되지 않는 값입니다 (${draft.taxType})`);
  checkAmount('rate', draft.rate);
  checkAmount('paidAmount', draft.paidAmount);
  checkDate('paidAt', draft.paidAt);
  for (const key of MILESTONE_KEYS) checkDate(`milestones.${key}.date`, draft.milestones[key].date);
}

export function validateExpense(input: ExpenseInput): void {
  if (input.category !== undefined && !EXPENSE_CATEGORIES.includes(input.category)) {
    throw new ValidationError(`category: 허용되지 않는 값입니다 (${input.category})`);
  }
  checkAmount('amount', input.amount);
  if (!isValidDate(input.spentAt)) throw new ValidationError(`spentAt: 날짜 형식이 올바르지 않습니다 (${input.spentAt})`);
}
