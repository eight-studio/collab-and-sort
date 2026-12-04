import { useState, type FormEvent } from 'react';
import { dueLabel } from '../domain/overview';
import type { PaymentRecord, SettlementCheck } from '../domain/settlementCheck';
import { formatDate, formatWon, parseAmount } from './format';

interface SettlementChecksProps {
  checks: SettlementCheck[];
  /** 'YYYY-MM-DD'. 입금일 기본값 */
  today: string;
  onOpen: (campaignId: string) => void;
  onRecord: (campaignId: string, record: PaymentRecord) => void;
}

function pill(check: SettlementCheck): { text: string; tone: string } {
  if (check.daysLeft === null) return { text: '지급일 미정', tone: 'none' };
  if (check.state === 'due') return { text: dueLabel(check.daysLeft), tone: 'late' };
  return { text: dueLabel(check.daysLeft), tone: 'soon' };
}

/** 업로드 완료 후 정산(대금 지급)을 기다리는 건. 지급일이 됐는데 미입금이면 강조하고 입금 처리 버튼을 준다 */
export function SettlementChecks({ checks, today, onOpen, onRecord }: SettlementChecksProps) {
  const [openId, setOpenId] = useState<string | null>(null);
  const dueCount = checks.filter((c) => c.state === 'due').length;

  return (
    <section className="checks" aria-label="정산 확인">
      <h3>
        정산 확인 <span className="muted">업로드 완료 후 대금 지급 전인 협업</span>
        {dueCount > 0 && <span className="due-pill late">확인 필요 {dueCount}건</span>}
      </h3>
      {checks.length === 0 ? (
        <p className="muted highlight-empty">정산을 기다리는 협업이 없어요.</p>
      ) : (
        <ul>
          {checks.map((c) => {
            const p = pill(c);
            return (
              <li key={c.campaignId} className={`check-row ${c.state === 'due' ? 'is-due' : ''}`}>
                <div className="check-main">
                  <span className={`due-pill ${p.tone}`}>{p.text}</span>
                  <button
                    type="button"
                    className="brand-link highlight-brand"
                    aria-label={`${c.brandName} 상세 열기`}
                    onClick={() => onOpen(c.campaignId)}
                  >
                    {c.brandName}
                  </button>
                  <span className="check-detail">
                    <span className="muted">대금 지급 {formatDate(c.date)}</span>
                    <span className={`highlight-meta ${c.unpaid > 0 ? 'warn' : ''}`}>
                      {c.paid > 0 && c.unpaid > 0 ? `부분 입금 · 잔액 ${formatWon(c.unpaid)}` : `미입금 ${formatWon(c.unpaid)}`}
                    </span>
                  </span>
                  {openId !== c.campaignId && (
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      aria-label={`${c.brandName} 입금 처리`}
                      onClick={() => setOpenId(c.campaignId)}
                    >
                      입금 처리
                    </button>
                  )}
                </div>
                {openId === c.campaignId && (
                  <PaymentForm
                    check={c}
                    today={today}
                    onCancel={() => setOpenId(null)}
                    onSubmit={(record) => {
                      onRecord(c.campaignId, record);
                      setOpenId(null);
                    }}
                  />
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

interface PaymentFormProps {
  check: SettlementCheck;
  today: string;
  onSubmit: (record: PaymentRecord) => void;
  onCancel: () => void;
}

function PaymentForm({ check, today, onSubmit, onCancel }: PaymentFormProps) {
  const [amount, setAmount] = useState(check.agreed);
  const [paidAt, setPaidAt] = useState(today);
  const partial = amount < check.agreed;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (paidAt === '') return;
    onSubmit({ amount, paidAt });
  };

  return (
    <form className="payment-form" aria-label={`${check.brandName} 입금 처리`} onSubmit={submit}>
      <label className="field">
        <span>실입금액 합계 (원)</span>
        <input
          className="input num"
          inputMode="numeric"
          value={amount === 0 ? '' : amount.toLocaleString('ko-KR')}
          placeholder="0"
          onChange={(e) => setAmount(parseAmount(e.target.value))}
          autoFocus
        />
      </label>
      <label className="field">
        <span>입금일</span>
        <input type="date" className="input" required value={paidAt} onChange={(e) => setPaidAt(e.target.value)} />
      </label>
      <p className={`payment-hint ${partial ? 'warn' : ''}`}>
        {partial
          ? `합의 금액 ${formatWon(check.agreed)}보다 적어 부분 입금으로 기록돼요. 정산 확인 목록에 남습니다.`
          : '대금 지급을 완료로 체크하고 정산 완료로 바꿉니다.'}
      </p>
      <div className="payment-actions">
        <button type="button" className="btn btn-ghost btn-sm" onClick={onCancel}>
          취소
        </button>
        <button type="submit" className="btn btn-primary btn-sm">
          {partial ? '부분 입금 기록' : '정산 완료 처리'}
        </button>
      </div>
    </form>
  );
}
