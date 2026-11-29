import { useState } from 'react';
import type { MonthGroup, SectionView } from '../domain/dashboard';
import { CampaignTable } from './CampaignTable';
import { formatWon } from './format';

interface DashboardProps {
  sections: SectionView[];
  onOpen: (id: string) => void;
}

/** 섹션(진행 중·지급 완료) → 월별 그룹 → 협업 표 + 요약 바 */
export function Dashboard({ sections, onOpen }: DashboardProps) {
  return (
    <div className="sections">
      {sections.map((section) => (
        <section key={section.section} className="section" aria-label={section.label}>
          <h2 className="section-title">
            {section.label}
            <span className="count-badge">{section.count}</span>
          </h2>
          {section.groups.length === 0 ? (
            <p className="section-empty">해당하는 협업이 없습니다.</p>
          ) : (
            section.groups.map((group) => (
              <MonthGroupBlock key={group.key} sectionKey={section.section} group={group} onOpen={onOpen} />
            ))
          )}
        </section>
      ))}
    </div>
  );
}

interface MonthGroupBlockProps {
  sectionKey: string;
  group: MonthGroup;
  onOpen: (id: string) => void;
}

function MonthGroupBlock({ sectionKey, group, onOpen }: MonthGroupBlockProps) {
  const [open, setOpen] = useState(true);
  const bodyId = `group-${sectionKey}-${group.key}`;

  return (
    <div className="month-group">
      <button
        type="button"
        className="month-toggle"
        aria-expanded={open}
        aria-controls={bodyId}
        onClick={() => setOpen((v) => !v)}
      >
        <span className={`chevron ${open ? 'open' : ''}`} aria-hidden>
          ▸
        </span>
        {group.label}
      </button>

      {open && (
        <div id={bodyId}>
          <CampaignTable campaigns={group.campaigns} onOpen={onOpen} />
        </div>
      )}

      <div className="month-summary" aria-label={`${group.label} 요약`}>
        <span>
          개수 <strong>{group.count}</strong>
        </span>
        <span>
          단가 합계 <strong>{formatWon(group.rateSum)}</strong>
        </span>
      </div>
    </div>
  );
}
