import { dueLabel, URGENT_WITHIN_DAYS, type Overview } from '../domain/overview';
import { formatDate, formatWon } from './format';

interface TodayOverviewProps {
  overview: Overview;
  /** 'YYYY-MM-DD' */
  today: string;
  onOpen: (campaignId: string) => void;
}

/** 첫 화면 상단: 이번 달 수익·미입금·이번 주 마감 카드 + 마감 임박·입금 지연 하이라이트 */
export function TodayOverview({ overview: o, today, onOpen }: TodayOverviewProps) {
  const month = Number(today.slice(5, 7));

  return (
    <section className="overview" aria-label="오늘 요약">
      <dl className="overview-cards">
        <div className="card">
          <dt>{month}월 확정 수익</dt>
          <dd>{formatWon(o.confirmedThisMonth)}</dd>
          <p className="card-sub">이번 달 업로드 {o.confirmedCount}건 합의 금액</p>
        </div>
        <div className="card">
          <dt>{month}월 입금</dt>
          <dd>{formatWon(o.paidThisMonth)}</dd>
          <p className="card-sub">입금일 기준 {o.paidCount}건</p>
        </div>
        <div className="card">
          <dt>미입금 금액</dt>
          <dd className={o.unpaid > 0 ? 'warn' : ''}>{formatWon(o.unpaid)}</dd>
          <p className="card-sub">전체 {o.unpaidCount}건</p>
        </div>
        <div className="card">
          <dt>이번 주 마감</dt>
          <dd>{o.dueThisWeek.length}건</dd>
          <p className="card-sub">월~일, 끝나지 않은 작업 일정</p>
        </div>
      </dl>

      <div className="highlights">
        <div className="highlight" role="group" aria-label="마감 임박">
          <h3>
            마감 임박 <span className="muted">D-{URGENT_WITHIN_DAYS} 이내·지난 일정</span>
          </h3>
          {o.urgent.length === 0 ? (
            <p className="muted highlight-empty">급한 일정이 없어요.</p>
          ) : (
            <ul>
              {o.urgent.map((item) => (
                <li key={`${item.campaignId}-${item.milestone}`}>
                  <button type="button" className="highlight-item" onClick={() => onOpen(item.campaignId)}>
                    <span className={`due-pill ${item.daysLeft < 0 ? 'late' : 'soon'}`}>{dueLabel(item.daysLeft)}</span>
                    <span className="highlight-brand">{item.brandName}</span>
                    <span className="muted">{item.label}</span>
                    <span className="highlight-meta">{formatDate(item.date)}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="highlight" role="group" aria-label="입금 지연">
          <h3>
            입금 지연 <span className="muted">대금 지급일이 지난 미입금 건</span>
          </h3>
          {o.overduePayments.length === 0 ? (
            <p className="muted highlight-empty">지연된 입금이 없어요.</p>
          ) : (
            <ul>
              {o.overduePayments.map((item) => (
                <li key={item.campaignId}>
                  <button type="button" className="highlight-item" onClick={() => onOpen(item.campaignId)}>
                    <span className="due-pill late">{dueLabel(-item.daysOverdue)}</span>
                    <span className="highlight-brand">{item.brandName}</span>
                    <span className="muted">{formatDate(item.date)}</span>
                    <span className="highlight-meta warn">{formatWon(item.unpaid)}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}
