const won = new Intl.NumberFormat('ko-KR');

export function formatWon(amount: number): string {
  return `${won.format(amount)}원`;
}

/** 'YYYY-MM-DD' → 'M/D (요일)', 없으면 '—' */
export function formatDate(date: string | null): string {
  if (date === null) return '—';
  const [y, m, d] = date.split('-').map(Number);
  const day = ['일', '월', '화', '수', '목', '금', '토'][new Date(y, m - 1, d).getDay()];
  return `${m}/${d} (${day})`;
}

/** 숫자만 남겨 정수로. 빈 값은 0 */
export function parseAmount(text: string): number {
  const digits = text.replace(/[^\d]/g, '');
  return digits === '' ? 0 : Number(digits);
}
