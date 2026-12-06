import { PLATFORM_LABELS, STATUS_LABELS, paymentDateOf, statusOf, uploadDateOf, type Campaign } from '../domain/campaign';
import { formatDate, formatWon } from './format';

interface CampaignTableProps {
  campaigns: Campaign[];
  onOpen: (id: string) => void;
}

/** 협업 리스트 표. 브랜드명을 누르면 상세가 열린다 */
export function CampaignTable({ campaigns, onOpen }: CampaignTableProps) {
  return (
    <table className="campaign-table">
      {/* 여러 표를 나란히 그려도 열 너비가 맞도록 고정 */}
      <colgroup>
        <col className="col-brand" />
        <col className="col-status" />
        <col className="col-date" />
        <col className="col-rate" />
        <col className="col-ox" />
        <col className="col-date" />
        <col className="col-platform" />
        <col />
      </colgroup>
      <thead>
        <tr>
          <th>브랜드</th>
          <th>진행상태</th>
          <th>업로드 예정일</th>
          <th className="num">단가</th>
          <th>2차활용</th>
          <th>대금 지급일</th>
          <th>협업 플랫폼</th>
          <th>비고</th>
        </tr>
      </thead>
      <tbody>
        {campaigns.map((c) => (
          <CampaignRow key={c.id} campaign={c} onOpen={onOpen} />
        ))}
      </tbody>
    </table>
  );
}

function CampaignRow({ campaign, onOpen }: { campaign: Campaign; onOpen: (id: string) => void }) {
  const status = statusOf(campaign);
  return (
    <tr>
      <td data-label="브랜드">
        <button type="button" className="brand-link" onClick={() => onOpen(campaign.id)}>
          {campaign.brandName}
        </button>
      </td>
      <td data-label="진행상태">
        <span className={`status-pill status-${status}`}>{STATUS_LABELS[status]}</span>
      </td>
      <td data-label="업로드 예정일">{formatDate(uploadDateOf(campaign))}</td>
      <td data-label="단가" className="num">
        {formatWon(campaign.rate)}
      </td>
      <td data-label="2차활용">
        <span className={`ox ${campaign.secondaryUsage ? 'o' : 'x'}`}>{campaign.secondaryUsage ? 'O' : 'X'}</span>
      </td>
      <td data-label="대금 지급일">{formatDate(paymentDateOf(campaign))}</td>
      <td data-label="협업 플랫폼">
        <div className="tags">
          {campaign.platforms.length === 0 ? (
            <span className="muted">—</span>
          ) : (
            campaign.platforms.map((p) => (
              <span key={p} className={`tag tag-${p}`}>
                {PLATFORM_LABELS[p]}
              </span>
            ))
          )}
        </div>
      </td>
      <td data-label="비고" className="note">
        {campaign.note || <span className="muted">—</span>}
      </td>
    </tr>
  );
}
