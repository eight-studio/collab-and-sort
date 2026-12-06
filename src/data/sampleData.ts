import type { CampaignInput } from '../domain/campaign';
import type { SeedExpenseInput } from '../storage/campaignStore';

/**
 * 화면 확인용 샘플 데이터.
 * 브랜드명·금액·메모는 모두 가상의 플레이스홀더다.
 * (공개 저장소이므로 실제 브랜드명·단가·날짜·연락처는 넣지 않는다)
 * 날짜는 오늘 기준 상대값으로 만들어서 언제 열어도 월별 그룹이 자연스럽게 보이게 한다.
 */
function relativeDate(today: Date) {
  return (offsetDays: number): string => {
    const date = new Date(today.getFullYear(), today.getMonth(), today.getDate() + offsetDays);
    const mm = String(date.getMonth() + 1).padStart(2, '0');
    const dd = String(date.getDate()).padStart(2, '0');
    return `${date.getFullYear()}-${mm}-${dd}`;
  };
}

export function buildSampleCampaigns(today: Date = new Date()): CampaignInput[] {
  const d = relativeDate(today);

  return [
    {
      brandName: '샘플 브랜드 A',
      rate: 100000,
      taxType: 'tax_invoice',
      secondaryUsage: false,
      platforms: ['instagram'],
      formats: ['reels'],
      note: '예시 메모',
      milestones: {
        planning: { date: d(-3), done: true, memo: '' },
        draft: { date: d(2), done: false, memo: '초안 피드백 대기' },
        final: { date: d(6), done: false, memo: '' },
        upload: { date: d(9), done: false, memo: '' },
        payment: { date: d(40), done: false, memo: '' },
      },
    },
    {
      brandName: '샘플 브랜드 B',
      rate: 200000,
      taxType: 'withholding',
      paidAmount: 100000,
      paidAt: d(-2),
      secondaryUsage: true,
      platforms: ['instagram', 'youtube', 'tiktok'],
      formats: ['reels', 'shorts', 'tiktok'],
      note: '2차 활용 기간 확인 필요',
      milestones: {
        planning: { date: d(-20), done: true, memo: '' },
        draft: { date: d(-14), done: true, memo: '' },
        final: { date: d(-9), done: true, memo: '' },
        upload: { date: d(-5), done: true, memo: '' },
        payment: { date: d(-3), done: false, memo: '잔금 입금 대기' },
      },
    },
    {
      brandName: '샘플 브랜드 C',
      rate: 150000,
      taxType: 'other',
      paidAmount: 150000,
      paidAt: d(-5),
      secondaryUsage: false,
      platforms: ['youtube'],
      formats: ['longform'],
      note: '',
      milestones: {
        planning: { date: d(-50), done: true, memo: '' },
        draft: { date: d(-45), done: true, memo: '' },
        final: { date: d(-40), done: true, memo: '' },
        upload: { date: d(-35), done: true, memo: '' },
        payment: { date: d(-5), done: true, memo: '' },
      },
    },
    {
      brandName: '샘플 브랜드 D',
      rate: 0,
      secondaryUsage: false,
      platforms: [],
      note: '단가 협의 중',
      milestones: {},
    },
  ];
}

/** 샘플 지출. campaignIndex는 buildSampleCampaigns 순서, null이면 일반 운영비 */
export function buildSampleExpenses(today: Date = new Date()): SeedExpenseInput[] {
  const d = relativeDate(today);
  return [
    { campaignIndex: 0, category: 'props', amount: 20000, spentAt: d(-4), memo: '촬영 소품' },
    { campaignIndex: 1, category: 'outsourcing', amount: 50000, spentAt: d(-10), memo: '외주 편집' },
    { campaignIndex: null, category: 'rental', amount: 30000, spentAt: d(-7), memo: '조명 대여' },
  ];
}
