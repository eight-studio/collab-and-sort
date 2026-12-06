import { describe, expect, it } from 'vitest';
import { normalizeDraft, type Campaign, type CampaignInput, type Expense } from './campaign';
import { buildCampaignCsv, CAMPAIGN_CSV_HEADER, campaignCsvRows, csvFileName, toCsv } from './csv';

function campaign(id: string, input: CampaignInput, createdAt = ''): Campaign {
  return { id, ...normalizeDraft(input), createdAt, updatedAt: '' };
}

function expense(campaignId: string | null, amount: number): Expense {
  return { id: `e-${amount}`, campaignId, category: 'other', amount, spentAt: '2026-12-01', memo: '', createdAt: '', updatedAt: '' };
}

describe('toCsv', () => {
  it('쉼표·큰따옴표·줄바꿈이 있는 칸만 큰따옴표로 감싸고, 줄 끝은 CRLF', () => {
    expect(toCsv([['a', 'b,c', 'say "hi"', '두\n줄', 1200]])).toBe('a,"b,c","say ""hi""","두\n줄",1200\r\n');
  });

  it('수식으로 실행될 수 있는 글자는 앞에 작은따옴표를 붙인다 (숫자는 그대로)', () => {
    expect(toCsv([['=1+1', '+82', '-메모', '@sum', -5000]])).toBe("'=1+1,'+82,'-메모,'@sum,-5000\r\n");
  });
});

describe('campaignCsvRows', () => {
  const a = campaign('a', {
    brandName: '샘플 A',
    rate: 300000,
    paidAmount: 100000,
    paidAt: '2026-12-02',
    taxType: 'withholding',
    secondaryUsage: true,
    platforms: ['instagram', 'youtube'],
    formats: ['reels', 'shorts'],
    note: '메모, 쉼표',
    milestones: {
      planning: { date: '2026-11-20', done: true },
      draft: { date: '2026-11-25', done: true },
      final: { date: '2026-11-28', done: true },
      upload: { date: '2026-12-01', done: true },
      payment: { date: '2027-01-31' },
    },
  });
  const nodate = campaign('b', { brandName: '샘플 B' });
  const later = campaign('c', { brandName: '샘플 C', rate: 50000, milestones: { upload: { date: '2026-12-20' } } });
  const rows = campaignCsvRows([nodate, later, a], [expense('a', 20000), expense('a', 5000), expense(null, 9999)]);

  it('업로드 예정일 순, 미정은 맨 뒤', () => {
    expect(rows.map((r) => r[0])).toEqual(['샘플 A', '샘플 C', '샘플 B']);
  });

  it('협업 1건의 일정·정산 값을 머리글 순서대로 담는다', () => {
    const header = [...CAMPAIGN_CSV_HEADER];
    expect(Object.fromEntries(header.map((h, i) => [h, rows[0][i]]))).toEqual({
      브랜드: '샘플 A',
      진행상태: '업로드 완료',
      '콘텐츠 형식': '릴스 / 쇼츠',
      '협업 플랫폼': '인스타 / 유튜브',
      '2차활용': 'O',
      '기획안 작성': '2026-11-20',
      '초안 제작': '2026-11-25',
      '최종본 제작': '2026-11-28',
      '업로드 일자': '2026-12-01',
      '대금 지급': '2027-01-31',
      '합의 금액': 300000,
      실입금액: 100000,
      입금일: '2026-12-02',
      '미입금 잔액': 200000,
      '입금 상태': '부분 입금',
      '지출 합계': 25000,
      순수익: 75000,
      '과세/정산 구분': '3.3% 원천징수',
      비고: '메모, 쉼표',
    });
  });

  it('빈 값은 빈 칸으로 둔다', () => {
    const b = rows[2];
    expect(b[2]).toBe('');
    expect(b[9]).toBe('');
    expect(b[14]).toBe('금액 미정');
  });
});

describe('buildCampaignCsv', () => {
  it('머리글 한 줄 + 협업 줄, 빈 목록이면 머리글만', () => {
    expect(buildCampaignCsv([], []).split('\r\n')).toEqual([CAMPAIGN_CSV_HEADER.join(','), '']);
    const csv = buildCampaignCsv([campaign('x', { brandName: '샘플 X', rate: 1000 })], []);
    expect(csv.split('\r\n')).toHaveLength(3);
    expect(csv).toContain('샘플 X,기획안 작성,,,X,,,,,,1000,0,,1000,미입금,0,0,미지정,');
  });

  it('파일 이름에 날짜를 붙인다', () => {
    expect(csvFileName('2026-12-07')).toBe('collab-and-sort_2026-12-07.csv');
  });
});
