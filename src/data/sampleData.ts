import type { CampaignInput } from '../domain/campaign';

/**
 * 화면 확인용 샘플 데이터.
 * 브랜드명·금액·메모는 모두 가상의 플레이스홀더다.
 * (공개 저장소이므로 실제 브랜드명·단가·날짜·연락처는 넣지 않는다)
 * 날짜는 오늘 기준 상대값으로 만들어서 언제 열어도 월별 그룹이 자연스럽게 보이게 한다.
 */
export function buildSampleCampaigns(today: Date = new Date()): CampaignInput[] {
  const d = (offsetDays: number): string => {
    const date = new Date(today.getFullYear(), today.getMonth(), today.getDate() + offsetDays);
    const mm = String(date.getMonth() + 1).padStart(2, '0');
    const dd = String(date.getDate()).padStart(2, '0');
    return `${date.getFullYear()}-${mm}-${dd}`;
  };

  return [
    {
      brandName: '샘플 브랜드 A',
      rate: 100000,
      secondaryUsage: false,
      platforms: ['instagram'],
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
      secondaryUsage: true,
      platforms: ['instagram', 'youtube', 'tiktok'],
      note: '2차 활용 기간 확인 필요',
      milestones: {
        planning: { date: d(-20), done: true, memo: '' },
        draft: { date: d(-14), done: true, memo: '' },
        final: { date: d(-9), done: true, memo: '' },
        upload: { date: d(-5), done: true, memo: '' },
        payment: { date: d(25), done: false, memo: '입금 확인 예정' },
      },
    },
    {
      brandName: '샘플 브랜드 C',
      rate: 150000,
      secondaryUsage: false,
      platforms: ['youtube'],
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
