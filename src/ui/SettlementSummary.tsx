import type { SettlementTotals } from '../domain/settlement';
import { formatWon } from './format';

interface SettlementSummaryProps {
  totals: SettlementTotals;
  onOpenOperating: () => void;
}

/** 전체 정산 요약: 총 합의액, 입금 완료, 미입금 잔액, 지출, 순수익 */
export function SettlementSummary({ totals, onOpenOperating }: SettlementSummaryProps) {
  return (
    <section className="settlement" aria-label="전체 정산 요약">
      <dl className="settlement-cards">
        <div className="card">
          <dt>총 합의액</dt>
          <dd>{formatWon(totals.agreed)}</dd>
        </div>
        <div className="card">
          <dt>입금 완료</dt>
          <dd>{formatWon(totals.paid)}</dd>
        </div>
        <div className="card">
          <dt>미입금 잔액</dt>
          <dd className={totals.unpaid > 0 ? 'warn' : ''}>{formatWon(totals.unpaid)}</dd>
          <p className="card-sub">{totals.unpaidCount}건</p>
        </div>
        <div className="card">
          <dt>지출</dt>
          <dd>{formatWon(totals.totalExpenses)}</dd>
          <p className="card-sub">
            건별 {formatWon(totals.campaignExpenses)} · 운영비 {formatWon(totals.operatingExpenses)}
          </p>
        </div>
        <div className="card">
          <dt>순수익</dt>
          <dd className={totals.net < 0 ? 'neg' : ''}>{formatWon(totals.net)}</dd>
          <p className="card-sub">입금 완료 − 지출</p>
        </div>
      </dl>
      <button type="button" className="btn btn-ghost settlement-op" onClick={onOpenOperating}>
        운영비 관리
      </button>
    </section>
  );
}
