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

  it('진행 중·지급 완료 섹션 안에 월별 그룹과 요약 바가 있다', () => {
    render(<App store={store} />);
    const active = screen.getByRole('region', { name: '진행 중' });
    const paid = screen.getByRole('region', { name: '지급 완료' });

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
    await userEvent.selectOptions(screen.getByLabelText('진행상태 필터'), '지급 완료');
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
