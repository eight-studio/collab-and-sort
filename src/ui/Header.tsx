import { useEffect, useRef, useState } from 'react';
import { STATUSES, STATUS_LABELS, type Status } from '../domain/campaign';
import type { CampaignFilter } from '../domain/filter';

interface HeaderProps {
  filter: CampaignFilter;
  onFilterChange: (filter: CampaignFilter) => void;
  onAdd: () => void;
  onSeedSample: () => void;
  onReset: () => void;
}

export function Header({ filter, onFilterChange, onAdd, onSeedSample, onReset }: HeaderProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const close = (e: MouseEvent) => {
      if (!menuRef.current?.contains(e.target as Node)) setMenuOpen(false);
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [menuOpen]);

  return (
    <header className="header">
      <div className="header-title">
        <h1>협업 관리</h1>
        <p>협업 일정과 단가를 한 화면에서</p>
      </div>

      <div className="header-controls">
        <input
          type="search"
          className="input search"
          placeholder="브랜드·비고 검색"
          aria-label="검색"
          value={filter.query}
          onChange={(e) => onFilterChange({ ...filter, query: e.target.value })}
        />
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
        <button type="button" className="btn btn-primary" onClick={onAdd}>
          + 신규 협업
        </button>
        <div className="menu" ref={menuRef}>
          <button
            type="button"
            className="btn btn-ghost"
            aria-label="데이터 관리"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((v) => !v)}
          >
            ⋯
          </button>
          {menuOpen && (
            <div className="menu-panel" role="menu">
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setMenuOpen(false);
                  onSeedSample();
                }}
              >
                샘플 데이터로 채우기
              </button>
              <button
                type="button"
                role="menuitem"
                className="danger"
                onClick={() => {
                  setMenuOpen(false);
                  onReset();
                }}
              >
                전체 초기화
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
