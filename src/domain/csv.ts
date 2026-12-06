import {
  CONTENT_FORMAT_LABELS,
  MILESTONE_KEYS,
  MILESTONE_LABELS,
  PLATFORM_LABELS,
  STATUS_LABELS,
  TAX_TYPE_LABELS,
  statusOf,
  uploadDateOf,
  type Campaign,
  type Expense,
} from './campaign';
import { campaignSettlement, PAYMENT_STATUS_LABELS } from './settlement';

/**
 * 협업·정산 내역 CSV 내보내기.
 * - 협업 1건 = 1줄. 금액은 쉼표 없는 원 단위 정수, 날짜는 'YYYY-MM-DD'.
 * - RFC 4180 형식(줄바꿈 CRLF, 필요한 칸만 큰따옴표). 파일로 저장할 때 앞에 BOM을 붙여 엑셀에서도 한글이 깨지지 않게 한다.
 */

/** 엑셀이 UTF-8로 알아보게 하는 표시 */
export const CSV_BOM = '﻿';

export type CsvCell = string | number;

/** 스프레드시트가 수식으로 실행할 수 있는 시작 문자 */
const FORMULA_START = /^[=+\-@\t\r]/;

function escapeCell(cell: CsvCell): string {
  if (typeof cell === 'number') return String(cell);
  // 사용자가 입력한 글자가 수식으로 실행되지 않게 앞에 작은따옴표를 붙인다
  const text = FORMULA_START.test(cell) ? `'${cell}` : cell;
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function toCsv(rows: readonly (readonly CsvCell[])[]): string {
  return rows.map((row) => row.map(escapeCell).join(',')).join('\r\n') + '\r\n';
}

export const CAMPAIGN_CSV_HEADER = [
  '브랜드',
  '진행상태',
  '콘텐츠 형식',
  '협업 플랫폼',
  '2차활용',
  ...MILESTONE_KEYS.map((k) => MILESTONE_LABELS[k]),
  '합의 금액',
  '실입금액',
  '입금일',
  '미입금 잔액',
  '입금 상태',
  '지출 합계',
  '순수익',
  '과세/정산 구분',
  '비고',
] as const;

function byUploadDate(a: Campaign, b: Campaign): number {
  const da = uploadDateOf(a);
  const db = uploadDateOf(b);
  if (da !== db) {
    if (da === null) return 1;
    if (db === null) return -1;
    return da.localeCompare(db);
  }
  return a.createdAt.localeCompare(b.createdAt);
}

/** 협업 목록 → CSV 행 (머리글 제외). 업로드 예정일 순, 미정은 맨 뒤 */
export function campaignCsvRows(campaigns: readonly Campaign[], expenses: readonly Expense[]): CsvCell[][] {
  return [...campaigns].sort(byUploadDate).map((c) => {
    const s = campaignSettlement(c, expenses);
    return [
      c.brandName,
      STATUS_LABELS[statusOf(c)],
      c.formats.map((f) => CONTENT_FORMAT_LABELS[f]).join(' / '),
      c.platforms.map((p) => PLATFORM_LABELS[p]).join(' / '),
      c.secondaryUsage ? 'O' : 'X',
      ...MILESTONE_KEYS.map((k) => c.milestones[k].date ?? ''),
      s.agreed,
      s.paid,
      c.paidAt ?? '',
      s.unpaid,
      PAYMENT_STATUS_LABELS[s.status],
      s.expenses,
      s.net,
      TAX_TYPE_LABELS[c.taxType],
      c.note,
    ];
  });
}

/** 머리글 포함 CSV 문자열 (BOM 없음) */
export function buildCampaignCsv(campaigns: readonly Campaign[], expenses: readonly Expense[]): string {
  return toCsv([[...CAMPAIGN_CSV_HEADER], ...campaignCsvRows(campaigns, expenses)]);
}

export function csvFileName(today: string): string {
  return `collab-and-sort_${today}.csv`;
}
