// @vitest-environment jsdom
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from './App';
import { CampaignStore, MemoryStorage } from './storage/campaignStore';

let store: CampaignStore;

beforeEach(() => {
  store = new CampaignStore(new MemoryStorage());
});

function rowOf(brand: string): HTMLElement {
  return screen.getByRole('button', { name: brand }).closest('tr')!;
}

function cell(row: HTMLElement, label: string): HTMLElement {
  return row.querySelector<HTMLElement>(`td[data-label="${label}"]`)!;
}

describe('빈 상태', () => {
  it('데이터가 없으면 빈 화면과 추가·샘플 버튼을 보여준다', async () => {
    render(<App store={store} />);
    expect(screen.getByText('아직 등록된 협업이 없어요')).toBeInTheDocument();
    await userEvent.click(screen.getAllByRole('button', { name: '샘플 데이터로 채우기' })[0]);
    expect(screen.getByRole('button', { name: '샘플 브랜드 A' })).toBeInTheDocument();
  });
});

describe('대시보드 구조', () => {
  beforeEach(() => {
    store.createCampaign({
      brandName: '브랜드 가',
      rate: 100000,
      secondaryUsage: true,
      platforms: ['instagram', 'tiktok'],
      note: '비고 메모',
      milestones: { upload: { date: '2026-12-10' }, payment: { date: '2027-01-10' } },
    });
    store.createCampaign({ brandName: '브랜드 나', rate: 50000, milestones: { upload: { date: '2026-12-20' } } });
    store.createCampaign({
      brandName: '브랜드 다',
      rate: 70000,
      milestones: {
        planning: { done: true },
        draft: { done: true },
        final: { done: true },
        upload: { done: true, date: '2026-10-01' },
        payment: { done: true },
      },
    });
  });

  it('진행 중·정산 완료 섹션 안에 월별 그룹과 요약 바가 있다', () => {
    render(<App store={store} />);
    const active = screen.getByRole('region', { name: '진행 중' });
    const paid = screen.getByRole('region', { name: '정산 완료' });

    expect(within(active).getByRole('button', { name: /2026년 12월/ })).toBeInTheDocument();
    const summary = within(active).getByLabelText('2026년 12월 요약');
    expect(summary).toHaveTextContent('개수 2');
    expect(summary).toHaveTextContent('단가 합계 150,000원');

    expect(within(paid).getByRole('button', { name: /2026년 10월/ })).toBeInTheDocument();
    expect(within(paid).getByRole('button', { name: '브랜드 다' })).toBeInTheDocument();
  });

  it('리스트에 정해진 컬럼이 순서대로 있고 값이 표시된다', () => {
    render(<App store={store} />);
    const headers = within(screen.getByRole('region', { name: '진행 중' }))
      .getAllByRole('columnheader')
      .slice(0, 8)
      .map((h) => h.textContent);
    expect(headers).toEqual(['브랜드', '진행상태', '업로드 예정일', '단가', '2차활용', '대금 지급일', '협업 플랫폼', '비고']);

    const row = rowOf('브랜드 가');
    expect(cell(row, '진행상태')).toHaveTextContent('기획안 작성');
    expect(cell(row, '업로드 예정일')).toHaveTextContent('12/10');
    expect(cell(row, '단가')).toHaveTextContent('100,000원');
    expect(cell(row, '2차활용')).toHaveTextContent('O');
    expect(cell(row, '대금 지급일')).toHaveTextContent('1/10');
    expect(cell(row, '협업 플랫폼')).toHaveTextContent('인스타틱톡');
    expect(cell(row, '비고')).toHaveTextContent('비고 메모');
  });

  it('월별 그룹을 접고 펼칠 수 있다', async () => {
    render(<App store={store} />);
    const toggle = screen.getByRole('button', { name: /2026년 12월/ });
    await userEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('button', { name: '브랜드 가' })).not.toBeInTheDocument();
    // 접어도 요약 바는 보인다
    expect(screen.getByLabelText('2026년 12월 요약')).toHaveTextContent('개수 2');
    await userEvent.click(toggle);
    expect(screen.getByRole('button', { name: '브랜드 가' })).toBeInTheDocument();
  });

  it('검색과 상태 필터로 거른다', async () => {
    render(<App store={store} />);
    await userEvent.type(screen.getByLabelText('검색'), '나');
    expect(screen.queryByRole('button', { name: '브랜드 가' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: '브랜드 나' })).toBeInTheDocument();

    await userEvent.clear(screen.getByLabelText('검색'));
    await userEvent.selectOptions(screen.getByLabelText('진행상태 필터'), '정산 완료');
    expect(screen.queryByRole('button', { name: '브랜드 가' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: '브랜드 다' })).toBeInTheDocument();
  });
});

describe('브랜드 상세 일정', () => {
  beforeEach(() => {
    store.createCampaign({ brandName: '브랜드 가', rate: 100000, milestones: { upload: { date: '2026-12-10' } } });
  });

  it('브랜드를 누르면 5단계 일정이 있는 상세 패널이 열린다', async () => {
    render(<App store={store} />);
    await userEvent.click(screen.getByRole('button', { name: '브랜드 가' }));
    const dialog = screen.getByRole('dialog');
    for (const label of ['기획안 작성', '초안 제작', '최종본 제작', '업로드 일자', '대금 지급']) {
      expect(within(dialog).getByLabelText(`${label} 날짜`)).toBeInTheDocument();
      expect(within(dialog).getByLabelText(`${label} 완료`)).toBeInTheDocument();
      expect(within(dialog).getByLabelText(`${label} 메모`)).toBeInTheDocument();
    }
    expect(within(dialog).getByLabelText('업로드 일자 날짜')).toHaveValue('2026-12-10');
  });

  it('상세에서 날짜·완료·메모를 저장하면 리스트 요약과 저장소에 반영된다', async () => {
    render(<App store={store} />);
    await userEvent.click(screen.getByRole('button', { name: '브랜드 가' }));
    const dialog = screen.getByRole('dialog');

    await userEvent.click(within(dialog).getByLabelText('기획안 작성 완료'));
    await userEvent.click(within(dialog).getByLabelText('초안 제작 완료'));
    const upload = within(dialog).getByLabelText('업로드 일자 날짜');
    await userEvent.clear(upload);
    await userEvent.type(upload, '2027-01-15');
    await userEvent.type(within(dialog).getByLabelText('대금 지급 날짜'), '2027-02-10');
    await userEvent.type(within(dialog).getByLabelText('초안 제작 메모'), '피드백 반영');
    await userEvent.click(within(dialog).getByRole('button', { name: '저장' }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    const row = rowOf('브랜드 가');
    expect(cell(row, '진행상태')).toHaveTextContent('최종본 제작');
    expect(cell(row, '업로드 예정일')).toHaveTextContent('1/15');
    expect(cell(row, '대금 지급일')).toHaveTextContent('2/10');
    expect(screen.getByRole('button', { name: /2027년 1월/ })).toBeInTheDocument();

    const saved = store.listCampaigns()[0];
    expect(saved.milestones.draft).toEqual({ date: null, done: true, memo: '피드백 반영' });
  });

  it('진행상태를 직접 바꾸면 마일스톤 완료 체크가 맞춰진다', async () => {
    render(<App store={store} />);
    await userEvent.click(screen.getByRole('button', { name: '브랜드 가' }));
    const dialog = screen.getByRole('dialog');
    await userEvent.selectOptions(within(dialog).getByLabelText('진행상태'), '업로드 완료');
    expect(within(dialog).getByLabelText('업로드 일자 완료')).toBeChecked();
    expect(within(dialog).getByLabelText('대금 지급 완료')).not.toBeChecked();
    await userEvent.click(within(dialog).getByRole('button', { name: '저장' }));
    expect(cell(rowOf('브랜드 가'), '진행상태')).toHaveTextContent('업로드 완료');
  });

  it('취소하면 바꾼 내용이 저장되지 않는다', async () => {
    render(<App store={store} />);
    await userEvent.click(screen.getByRole('button', { name: '브랜드 가' }));
    await userEvent.click(screen.getByLabelText('기획안 작성 완료'));
    await userEvent.click(screen.getByRole('button', { name: '취소' }));
    expect(cell(rowOf('브랜드 가'), '진행상태')).toHaveTextContent('기획안 작성');
  });
});

describe('신규·삭제·초기화', () => {
  it('신규 협업을 입력해 추가한다 (브랜드명이 비면 오류)', async () => {
    render(<App store={store} />);
    await userEvent.click(screen.getAllByRole('button', { name: '+ 신규 협업' })[0]);
    const dialog = screen.getByRole('dialog');
    await userEvent.click(within(dialog).getByRole('button', { name: '저장' }));
    expect(within(dialog).getByRole('alert')).toHaveTextContent('브랜드명을 입력해 주세요');

    await userEvent.type(within(dialog).getByPlaceholderText('브랜드명 입력'), '새 브랜드');
    await userEvent.type(within(dialog).getByPlaceholderText('0'), '120000');
    await userEvent.click(within(dialog).getByRole('button', { name: '유튜브' }));
    await userEvent.click(within(dialog).getByRole('radio', { name: 'O' }));
    await userEvent.click(within(dialog).getByRole('button', { name: '저장' }));

    const row = rowOf('새 브랜드');
    expect(cell(row, '단가')).toHaveTextContent('120,000원');
    expect(cell(row, '협업 플랫폼')).toHaveTextContent('유튜브');
    expect(cell(row, '2차활용')).toHaveTextContent('O');
    expect(screen.getByLabelText('업로드일 미정 요약')).toHaveTextContent('개수 1');
  });

  it('삭제는 확인을 받은 뒤에만 지운다', async () => {
    store.createCampaign({ brandName: '브랜드 가' });
    const confirm = vi.fn().mockReturnValueOnce(false).mockReturnValueOnce(true);
    render(<App store={store} confirm={confirm} />);

    await userEvent.click(screen.getByRole('button', { name: '브랜드 가' }));
    await userEvent.click(screen.getByRole('button', { name: '삭제' }));
    expect(store.listCampaigns()).toHaveLength(1);

    await userEvent.click(screen.getByRole('button', { name: '삭제' }));
    expect(store.listCampaigns()).toHaveLength(0);
    expect(screen.getByText('아직 등록된 협업이 없어요')).toBeInTheDocument();
  });

  it('전체 초기화는 확인 후 모든 데이터를 지운다', async () => {
    store.createCampaign({ brandName: '브랜드 가' });
    render(<App store={store} confirm={() => true} />);
    await userEvent.click(screen.getByRole('button', { name: '데이터 관리' }));
    await userEvent.click(screen.getByRole('menuitem', { name: '전체 초기화' }));
    expect(store.listCampaigns()).toHaveLength(0);
    expect(screen.getByText('아직 등록된 협업이 없어요')).toBeInTheDocument();
  });
});

describe('정산 (#4 완료 조건)', () => {
  const TODAY = '2026-11-30';
  const summary = () => screen.getByRole('region', { name: '전체 정산 요약' });
  const card = (label: string) => within(summary()).getByText(label).closest('.card') as HTMLElement;

  beforeEach(() => {
    store.createCampaign({ brandName: '브랜드 가', rate: 500000, milestones: { upload: { date: '2026-12-10' } } });
    store.createCampaign({ brandName: '브랜드 나', rate: 200000, paidAmount: 200000 });
  });

  it('전체 정산 요약에 총 합의액·입금 완료·미입금·지출·순수익이 보인다', () => {
    render(<App store={store} today={TODAY} />);
    expect(card('총 합의액')).toHaveTextContent('700,000원');
    expect(card('입금 완료')).toHaveTextContent('200,000원');
    expect(card('미입금 잔액')).toHaveTextContent('500,000원');
    expect(card('미입금 잔액')).toHaveTextContent('1건');
    expect(card('지출')).toHaveTextContent('0원');
    expect(card('순수익')).toHaveTextContent('200,000원');
  });

  it('상세에서 입금액을 입력하면 건별 요약이 바로 바뀌고, 저장하면 전체 요약에 반영된다', async () => {
    render(<App store={store} today={TODAY} />);
    await userEvent.click(screen.getByRole('button', { name: '브랜드 가' }));
    const dialog = screen.getByRole('dialog');
    const money = within(dialog).getByLabelText('정산 요약');
    expect(money).toHaveTextContent('미입금');
    expect(money).toHaveTextContent('500,000원');

    await userEvent.selectOptions(within(dialog).getByLabelText('과세/정산 구분'), '3.3% 원천징수');
    await userEvent.type(within(dialog).getByLabelText('실입금액 (원)'), '300000');
    await userEvent.type(within(dialog).getByLabelText('입금일'), '2026-11-28');
    expect(money).toHaveTextContent('부분 입금');
    expect(within(money).getByText('미입금 잔액').nextElementSibling).toHaveTextContent('200,000원');

    await userEvent.click(within(dialog).getByRole('button', { name: '저장' }));
    expect(card('입금 완료')).toHaveTextContent('500,000원');
    expect(card('미입금 잔액')).toHaveTextContent('200,000원');
    expect(store.listCampaigns()[0]).toMatchObject({
      paidAmount: 300000,
      paidAt: '2026-11-28',
      taxType: 'withholding',
    });
  });

  it('상세에서 지출을 추가·삭제하면 건별·전체 순수익이 맞게 바뀐다', async () => {
    const confirm = vi.fn(() => true);
    render(<App store={store} today={TODAY} confirm={confirm} />);
    await userEvent.click(screen.getByRole('button', { name: '브랜드 나' }));
    const dialog = screen.getByRole('dialog');

    await userEvent.selectOptions(within(dialog).getByLabelText('지출 항목'), '외주 편집');
    await userEvent.type(within(dialog).getByLabelText('지출 금액'), '50000');
    await userEvent.type(within(dialog).getByLabelText('지출 메모'), '편집비');
    await userEvent.click(within(dialog).getByRole('button', { name: '지출 추가' }));

    expect(within(dialog).getByRole('list', { name: '지출 목록' })).toHaveTextContent('외주 편집편집비');
    const money = within(dialog).getByLabelText('정산 요약');
    expect(within(money).getByText('순수익 (입금 기준)').nextElementSibling).toHaveTextContent('150,000원');
    expect(store.listExpenses()[0]).toMatchObject({ category: 'outsourcing', amount: 50000, spentAt: TODAY });
    // 지출은 저장 버튼 없이 바로 반영된다
    expect(card('지출')).toHaveTextContent('50,000원');
    expect(card('순수익')).toHaveTextContent('150,000원');

    await userEvent.click(within(dialog).getByRole('button', { name: '외주 편집 50,000원 지출 삭제' }));
    expect(confirm).toHaveBeenCalled();
    expect(store.listExpenses()).toHaveLength(0);
    expect(card('순수익')).toHaveTextContent('200,000원');
  });

  it('지출 금액이 비어 있으면 추가하지 않는다', async () => {
    render(<App store={store} today={TODAY} />);
    await userEvent.click(screen.getByRole('button', { name: '브랜드 나' }));
    const dialog = screen.getByRole('dialog');
    await userEvent.click(within(dialog).getByRole('button', { name: '지출 추가' }));
    expect(within(dialog).getByRole('alert')).toHaveTextContent('금액을 입력해 주세요');
    expect(store.listExpenses()).toHaveLength(0);
  });

  it('지출 입력칸에서 Enter를 누르면 협업 저장이 아니라 지출 추가로 처리된다', async () => {
    render(<App store={store} today={TODAY} />);
    await userEvent.click(screen.getByRole('button', { name: '브랜드 나' }));
    const dialog = screen.getByRole('dialog');
    await userEvent.type(within(dialog).getByLabelText('지출 금액'), '1000{Enter}');
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(store.listExpenses()).toHaveLength(1);
  });

  it('신규 협업에서는 저장 후 지출을 추가하라는 안내가 보인다', async () => {
    render(<App store={store} today={TODAY} />);
    await userEvent.click(screen.getAllByRole('button', { name: '+ 신규 협업' })[0]);
    expect(screen.getByText('협업을 저장한 뒤 지출을 추가할 수 있어요.')).toBeInTheDocument();
  });

  it('운영비를 추가하면 전체 지출과 순수익에 포함된다', async () => {
    render(<App store={store} today={TODAY} />);
    await userEvent.click(screen.getByRole('button', { name: '운영비 관리' }));
    const dialog = screen.getByRole('dialog', { name: '운영비' });
    await userEvent.selectOptions(within(dialog).getByLabelText('지출 항목'), '스튜디오/장비 대여');
    await userEvent.type(within(dialog).getByLabelText('지출 금액'), '30000');
    await userEvent.click(within(dialog).getByRole('button', { name: '지출 추가' }));

    expect(store.listExpensesByCampaign(null)).toHaveLength(1);
    await userEvent.click(within(dialog).getByRole('button', { name: '닫기' }));
    expect(card('지출')).toHaveTextContent('30,000원');
    expect(card('지출')).toHaveTextContent('운영비 30,000원');
    expect(card('순수익')).toHaveTextContent('170,000원');
  });
});

describe('오늘 요약 (#5 완료 조건)', () => {
  const TODAY = '2026-12-03'; // 목요일
  const overview = () => screen.getByRole('region', { name: '오늘 요약' });
  const card = (label: string) => within(overview()).getByText(label).closest('.card') as HTMLElement;
  const urgent = () => within(overview()).getByRole('group', { name: '마감 임박' });
  const overdue = () => within(overview()).getByRole('group', { name: '입금 지연' });

  beforeEach(() => {
    store.createCampaign({
      brandName: '브랜드 가',
      rate: 300000,
      milestones: { draft: { date: '2026-12-04' }, upload: { date: '2026-12-20' } },
    });
    store.createCampaign({
      brandName: '브랜드 나',
      rate: 200000,
      paidAmount: 50000,
      paidAt: '2026-12-01',
      milestones: {
        planning: { done: true },
        draft: { done: true },
        final: { done: true },
        upload: { done: true, date: '2026-11-20' },
        payment: { date: '2026-11-28' },
      },
    });
    store.createCampaign({ brandName: '브랜드 다', rate: 100000, milestones: { final: { date: '2026-12-15' } } });
  });

  it('상단 카드에 이번 달 확정·입금 수익, 미입금 금액, 이번 주 마감이 보인다', () => {
    render(<App store={store} today={TODAY} />);
    expect(card('12월 확정 수익')).toHaveTextContent('300,000원');
    expect(card('12월 확정 수익')).toHaveTextContent('1건');
    expect(card('12월 입금')).toHaveTextContent('50,000원');
    expect(card('미입금 금액')).toHaveTextContent('550,000원');
    expect(card('미입금 금액')).toHaveTextContent('3건');
    expect(card('이번 주 마감')).toHaveTextContent('1건');
  });

  it('마감 임박과 입금 지연 건이 하이라이트된다', () => {
    render(<App store={store} today={TODAY} />);
    const urgentItem = within(urgent()).getByRole('button', { name: /브랜드 가/ });
    expect(urgentItem).toHaveTextContent('내일');
    expect(urgentItem).toHaveTextContent('초안 제작');
    expect(within(urgent()).queryByRole('button', { name: /브랜드 다/ })).not.toBeInTheDocument();

    const overdueItem = within(overdue()).getByRole('button', { name: /브랜드 나/ });
    expect(overdueItem).toHaveTextContent('5일 지남');
    expect(overdueItem).toHaveTextContent('150,000원');
  });

  it('하이라이트를 누르면 상세가 열리고, 처리하면 하이라이트에서 빠진다', async () => {
    render(<App store={store} today={TODAY} />);
    await userEvent.click(within(urgent()).getByRole('button', { name: /브랜드 가/ }));
    const drawer = screen.getByRole('dialog');
    expect(within(drawer).getByRole('heading', { name: '브랜드 가' })).toBeInTheDocument();

    await userEvent.click(within(drawer).getByRole('checkbox', { name: /초안 제작/ }));
    await userEvent.click(within(drawer).getByRole('button', { name: '저장' }));
    expect(within(urgent()).getByText('급한 일정이 없어요.')).toBeInTheDocument();
    expect(card('이번 주 마감')).toHaveTextContent('0건');
  });

  it('입금액을 다 채우면 입금 지연에서 빠진다', async () => {
    render(<App store={store} today={TODAY} />);
    await userEvent.click(within(overdue()).getByRole('button', { name: /브랜드 나/ }));
    const amount = within(screen.getByRole('dialog')).getByLabelText('실입금액 (원)');
    await userEvent.clear(amount);
    await userEvent.type(amount, '200000');
    await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: '저장' }));
    expect(within(overdue()).getByText('지연된 입금이 없어요.')).toBeInTheDocument();
    expect(card('미입금 금액')).toHaveTextContent('400,000원');
  });
});

describe('정산 확인 (#6 완료 조건)', () => {
  const TODAY = '2026-12-05';
  const checks = () => screen.getByRole('region', { name: '정산 확인' });
  const doneBeforeUpload = { planning: { done: true }, draft: { done: true }, final: { done: true } };

  it('업로드 완료로 바꾸면 대금 지급일이 다음 달 말일로 채워지고 정산 확인 항목이 생긴다', async () => {
    store.createCampaign({ brandName: '브랜드 가', rate: 100000, milestones: { ...doneBeforeUpload, upload: { date: '2026-12-04' } } });
    render(<App store={store} today={TODAY} />);
    expect(within(checks()).getByText('정산을 기다리는 협업이 없어요.')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: '브랜드 가' }));
    const drawer = screen.getByRole('dialog');
    await userEvent.click(within(drawer).getByLabelText('업로드 일자 완료'));
    expect(within(drawer).getByLabelText('대금 지급 날짜')).toHaveValue('2027-01-31');
    expect(within(drawer).getByRole('status')).toHaveTextContent('대금 지급일을 1/31');
    await userEvent.click(within(drawer).getByRole('button', { name: '저장' }));

    const row = within(checks()).getByRole('button', { name: '브랜드 가 상세 열기' }).closest('li')!;
    expect(row).toHaveTextContent('D-57');
    expect(row).toHaveTextContent('미입금 100,000원');
    expect(cell(rowOf('브랜드 가'), '대금 지급일')).toHaveTextContent('1/31');
  });

  it('대금 지급일이 지난 미입금 건은 강조되고, 입금 처리하면 정산 완료로 바뀐다', async () => {
    store.createCampaign({
      brandName: '브랜드 나',
      rate: 200000,
      milestones: { ...doneBeforeUpload, upload: { done: true, date: '2026-11-10' }, payment: { date: '2026-11-30' } },
    });
    render(<App store={store} today={TODAY} />);
    const row = within(checks()).getByRole('button', { name: '브랜드 나 상세 열기' }).closest('li')!;
    expect(row).toHaveClass('is-due');
    expect(row).toHaveTextContent('5일 지남');
    expect(checks()).toHaveTextContent('확인 필요 1건');

    await userEvent.click(within(checks()).getByRole('button', { name: '브랜드 나 입금 처리' }));
    const form = within(checks()).getByRole('form', { name: '브랜드 나 입금 처리' });
    expect(within(form).getByLabelText('실입금액 합계 (원)')).toHaveValue('200,000');
    expect(within(form).getByLabelText('입금일')).toHaveValue(TODAY);
    await userEvent.click(within(form).getByRole('button', { name: '정산 완료 처리' }));

    expect(within(checks()).getByText('정산을 기다리는 협업이 없어요.')).toBeInTheDocument();
    expect(cell(rowOf('브랜드 나'), '진행상태')).toHaveTextContent('정산 완료');
    expect(within(screen.getByRole('region', { name: '정산 완료' })).getByRole('button', { name: '브랜드 나' })).toBeInTheDocument();
    expect(store.getCampaign(store.listCampaigns()[0].id)).toMatchObject({ paidAmount: 200000, paidAt: TODAY });
  });

  it('합의 금액보다 적게 입금하면 부분 입금으로 기록되고 목록에 남는다', async () => {
    store.createCampaign({
      brandName: '브랜드 다',
      rate: 200000,
      milestones: { ...doneBeforeUpload, upload: { done: true, date: '2026-11-10' }, payment: { date: '2026-11-30' } },
    });
    render(<App store={store} today={TODAY} />);
    await userEvent.click(within(checks()).getByRole('button', { name: '브랜드 다 입금 처리' }));
    const form = within(checks()).getByRole('form', { name: '브랜드 다 입금 처리' });
    const amount = within(form).getByLabelText('실입금액 합계 (원)');
    await userEvent.clear(amount);
    await userEvent.type(amount, '80000');
    expect(form).toHaveTextContent('부분 입금으로 기록돼요');
    await userEvent.click(within(form).getByRole('button', { name: '부분 입금 기록' }));

    const row = within(checks()).getByRole('button', { name: '브랜드 다 상세 열기' }).closest('li')!;
    expect(row).toHaveTextContent('부분 입금 · 잔액 120,000원');
    expect(cell(rowOf('브랜드 다'), '진행상태')).toHaveTextContent('업로드 완료');
  });

  it('상세에서 대금 지급만 완료로 체크하고 미입금이 남으면 안내한다', async () => {
    store.createCampaign({ brandName: '브랜드 라', rate: 100000, milestones: { ...doneBeforeUpload, upload: { done: true } } });
    render(<App store={store} today={TODAY} />);
    await userEvent.click(screen.getByRole('button', { name: '브랜드 라' }));
    const drawer = screen.getByRole('dialog');
    await userEvent.click(within(drawer).getByLabelText('대금 지급 완료'));
    expect(within(drawer).getByRole('note')).toHaveTextContent('미입금 잔액이 100,000원 남아 있어요');
  });
});

describe('필터 조합과 CSV 내보내기 (#7 완료 조건)', () => {
  const TODAY = '2026-12-07';
  const done4 = { planning: { done: true }, draft: { done: true }, final: { done: true }, upload: { done: true } };

  beforeEach(() => {
    store.createCampaign({
      brandName: '브랜드 가',
      rate: 300000,
      paidAmount: 300000,
      formats: ['reels'],
      platforms: ['instagram'],
      milestones: { ...done4, upload: { done: true, date: '2026-11-10' }, payment: { done: true, date: '2026-11-30' } },
    });
    store.createCampaign({
      brandName: '브랜드 나',
      rate: 200000,
      paidAmount: 50000,
      formats: ['reels', 'shorts'],
      note: '잔금, 확인 필요',
      milestones: { ...done4, upload: { done: true, date: '2026-12-01' } },
    });
    store.createCampaign({ brandName: '브랜드 다', rate: 100000, formats: ['tiktok'], milestones: { upload: { date: '2026-12-20' } } });
  });

  const visibleBrands = () =>
    screen.queryAllByRole('button', { name: /^브랜드 [가-힣]$/ }).map((b) => b.textContent);

  it('콘텐츠 형식·진행상태·정산 상태 필터를 조합하면 모두 맞는 협업만 남는다', async () => {
    render(<App store={store} today={TODAY} />);
    expect(screen.getByText('전체 협업 3건')).toBeInTheDocument();

    await userEvent.selectOptions(screen.getByLabelText('콘텐츠 형식 필터'), '릴스');
    expect(visibleBrands()).toEqual(['브랜드 나', '브랜드 가']);
    expect(screen.getByText('조건에 맞는 협업 2건')).toBeInTheDocument();

    await userEvent.selectOptions(screen.getByLabelText('정산 상태 필터'), '부분 입금');
    expect(visibleBrands()).toEqual(['브랜드 나']);

    await userEvent.selectOptions(screen.getByLabelText('진행상태 필터'), '정산 완료');
    expect(visibleBrands()).toEqual([]);
    expect(screen.getByText('검색·필터 조건에 맞는 협업이 없습니다.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'CSV 내보내기' })).toBeDisabled();

    await userEvent.click(screen.getByRole('button', { name: '조건 초기화' }));
    expect(screen.getByText('전체 협업 3건')).toBeInTheDocument();
  });

  it('지금 조건에 맞는 협업만 UTF-8(BOM) CSV 파일로 내려받는다', async () => {
    const download = vi.fn();
    render(<App store={store} today={TODAY} download={download} />);
    await userEvent.selectOptions(screen.getByLabelText('콘텐츠 형식 필터'), '릴스');
    await userEvent.click(screen.getByRole('button', { name: 'CSV 내보내기' }));

    expect(download).toHaveBeenCalledTimes(1);
    const [fileName, content] = download.mock.calls[0] as [string, string];
    expect(fileName).toBe('collab-and-sort_2026-12-07.csv');
    expect(content.startsWith('﻿브랜드,진행상태,콘텐츠 형식,')).toBe(true);
    const lines = content.slice(1).split('\r\n');
    expect(lines).toHaveLength(4); // 머리글 + 2건 + 마지막 빈 줄
    expect(lines[1]).toMatch(/^브랜드 가,정산 완료,릴스,인스타,/);
    expect(lines[2]).toMatch(/^브랜드 나,업로드 완료,릴스 \/ 쇼츠,/);
    expect(lines[2]).toContain(',200000,50000,,150000,부분 입금,');
    expect(lines[2].endsWith(',"잔금, 확인 필요"')).toBe(true);
    expect(content).not.toContain('브랜드 다');
  });

  it('상세 패널에서 콘텐츠 형식을 고르고 저장하면 필터에 반영된다', async () => {
    render(<App store={store} today={TODAY} />);
    await userEvent.click(screen.getByRole('button', { name: '브랜드 다' }));
    const drawer = screen.getByRole('dialog');
    await userEvent.click(within(drawer).getByRole('button', { name: '롱폼' }));
    await userEvent.click(within(drawer).getByRole('button', { name: '저장' }));

    await userEvent.selectOptions(screen.getByLabelText('콘텐츠 형식 필터'), '롱폼');
    expect(visibleBrands()).toEqual(['브랜드 다']);
  });
});
