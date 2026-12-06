import { CONTENT_FORMATS, CONTENT_FORMAT_LABELS, STATUSES, STATUS_LABELS, type ContentFormat, type Status } from '../domain/campaign';
import { EMPTY_FILTER, isFilterActive, type CampaignFilter } from '../domain/filter';
import { PAYMENT_STATUSES, PAYMENT_STATUS_LABELS, type PaymentStatus } from '../domain/settlement';

interface FilterBarProps {
  filter: CampaignFilter;
  onFilterChange: (filter: CampaignFilter) => void;
  /** 조건에 맞는 협업 수 */
  count: number;
  onExportCsv: () => void;
}

/** 대시보드 위 필터 줄: 진행상태·콘텐츠 형식·정산 상태 조합 + 조건에 맞는 협업 CSV 내보내기 */
export function FilterBar({ filter, onFilterChange, count, onExportCsv }: FilterBarProps) {
  const active = isFilterActive(filter);

  return (
    <div className="filter-bar" role="group" aria-label="필터">
      <select
        className="input"
        aria-label="진행상태 필터"
        value={filter.status ?? ''}
        onChange={(e) => onFilterChange({ ...filter, status: (e.target.value || null) as Status | null })}
      >
        <option value="">전체 상태</option>
        {STATUSES.map((s) => (
          <option key={s} value={s}>
            {STATUS_LABELS[s]}
          </option>
        ))}
      </select>
      <select
        className="input"
        aria-label="콘텐츠 형식 필터"
        value={filter.format ?? ''}
        onChange={(e) => onFilterChange({ ...filter, format: (e.target.value || null) as ContentFormat | null })}
      >
        <option value="">전체 형식</option>
        {CONTENT_FORMATS.map((f) => (
          <option key={f} value={f}>
            {CONTENT_FORMAT_LABELS[f]}
          </option>
        ))}
      </select>
      <select
        className="input"
        aria-label="정산 상태 필터"
        value={filter.payment ?? ''}
        onChange={(e) => onFilterChange({ ...filter, payment: (e.target.value || null) as PaymentStatus | null })}
      >
        <option value="">전체 정산 상태</option>
        {PAYMENT_STATUSES.map((p) => (
          <option key={p} value={p}>
            {PAYMENT_STATUS_LABELS[p]}
          </option>
        ))}
      </select>
      {active && (
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => onFilterChange(EMPTY_FILTER)}>
          조건 초기화
        </button>
      )}

      <span className="spacer" />
      <span className="filter-count muted" aria-live="polite">
        {active ? `조건에 맞는 협업 ${count}건` : `전체 협업 ${count}건`}
      </span>
      <button type="button" className="btn btn-sm" onClick={onExportCsv} disabled={count === 0}>
        CSV 내보내기
      </button>
    </div>
  );
}
