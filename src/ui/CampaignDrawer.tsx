import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  deriveStatus,
  MILESTONE_KEYS,
  MILESTONE_LABELS,
  milestonesForStatus,
  PLATFORMS,
  PLATFORM_LABELS,
  STATUSES,
  STATUS_LABELS,
  ValidationError,
  type CampaignDraft,
  type Milestone,
  type MilestoneKey,
  type Platform,
  type Status,
} from '../domain/campaign';
import { parseAmount } from './format';

interface CampaignDrawerProps {
  /** 새 협업이면 null */
  campaignId: string | null;
  initial: CampaignDraft;
  onSave: (draft: CampaignDraft) => void;
  onDelete?: () => void;
  onClose: () => void;
}

/** 브랜드 상세: 기본 정보 + 5단계 핵심 일정 입력·수정·조회 */
export function CampaignDrawer({ campaignId, initial, onSave, onDelete, onClose }: CampaignDrawerProps) {
  const [draft, setDraft] = useState<CampaignDraft>(initial);
  const [error, setError] = useState<string | null>(null);
  const firstFieldRef = useRef<HTMLInputElement>(null);
  const isNew = campaignId === null;
  const status = deriveStatus(draft.milestones);

  useEffect(() => {
    firstFieldRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  const set = <K extends keyof CampaignDraft>(key: K, value: CampaignDraft[K]) =>
    setDraft((d) => ({ ...d, [key]: value }));

  const setMilestone = (key: MilestoneKey, patch: Partial<Milestone>) =>
    setDraft((d) => ({ ...d, milestones: { ...d.milestones, [key]: { ...d.milestones[key], ...patch } } }));

  const togglePlatform = (p: Platform) =>
    set('platforms', draft.platforms.includes(p) ? draft.platforms.filter((x) => x !== p) : [...draft.platforms, p]);

  const changeStatus = (next: Status) => set('milestones', milestonesForStatus(draft.milestones, next));

  const submit = (e: FormEvent) => {
    e.preventDefault();
    try {
      onSave(draft);
    } catch (err) {
      if (err instanceof ValidationError) setError(err.message.replace(/^[\w.]+: /, ''));
      else throw err;
    }
  };

  return (
    <div className="drawer-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <aside className="drawer" role="dialog" aria-modal="true" aria-labelledby="drawer-title">
        <form onSubmit={submit} className="drawer-form">
          <header className="drawer-header">
            <h2 id="drawer-title">{isNew ? '신규 협업' : draft.brandName || '협업 상세'}</h2>
            <button type="button" className="btn btn-ghost" aria-label="닫기" onClick={onClose}>
              ✕
            </button>
          </header>

          <div className="drawer-body">
            <fieldset className="field-group">
              <legend>기본 정보</legend>

              <label className="field">
                <span>브랜드</span>
                <input
                  ref={firstFieldRef}
                  className="input"
                  placeholder="브랜드명 입력"
                  value={draft.brandName}
                  onChange={(e) => set('brandName', e.target.value)}
                />
              </label>

              <div className="field-row">
                <label className="field">
                  <span>단가 (원)</span>
                  <input
                    className="input num"
                    inputMode="numeric"
                    placeholder="0"
                    value={draft.rate === 0 ? '' : draft.rate.toLocaleString('ko-KR')}
                    onChange={(e) => set('rate', parseAmount(e.target.value))}
                  />
                </label>
                <label className="field">
                  <span>진행상태</span>
                  <select
                    className="input"
                    value={status}
                    onChange={(e) => changeStatus(e.target.value as Status)}
                  >
                    {STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {STATUS_LABELS[s]}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="field">
                <span>2차활용</span>
                <div className="segmented" role="radiogroup" aria-label="2차활용">
                  {[true, false].map((v) => (
                    <button
                      key={String(v)}
                      type="button"
                      role="radio"
                      aria-checked={draft.secondaryUsage === v}
                      className={draft.secondaryUsage === v ? 'active' : ''}
                      onClick={() => set('secondaryUsage', v)}
                    >
                      {v ? 'O' : 'X'}
                    </button>
                  ))}
                </div>
              </div>

              <div className="field">
                <span>협업 플랫폼</span>
                <div className="tag-picker" role="group" aria-label="협업 플랫폼">
                  {PLATFORMS.map((p) => (
                    <button
                      key={p}
                      type="button"
                      aria-pressed={draft.platforms.includes(p)}
                      className={`tag tag-${p} ${draft.platforms.includes(p) ? 'selected' : ''}`}
                      onClick={() => togglePlatform(p)}
                    >
                      {PLATFORM_LABELS[p]}
                    </button>
                  ))}
                </div>
              </div>

              <label className="field">
                <span>비고</span>
                <textarea
                  className="input"
                  rows={2}
                  placeholder="메모"
                  value={draft.note}
                  onChange={(e) => set('note', e.target.value)}
                />
              </label>
            </fieldset>

            <fieldset className="field-group">
              <legend>핵심 일정</legend>
              <ol className="milestones">
                {MILESTONE_KEYS.map((key, i) => {
                  const m = draft.milestones[key];
                  const label = MILESTONE_LABELS[key];
                  return (
                    <li key={key} className={`milestone ${m.done ? 'done' : ''}`}>
                      <div className="milestone-head">
                        <span className="step">{i + 1}</span>
                        <span className="milestone-label">{label}</span>
                        <label className="check">
                          <input
                            type="checkbox"
                            checked={m.done}
                            aria-label={`${label} 완료`}
                            onChange={(e) => setMilestone(key, { done: e.target.checked })}
                          />
                          완료
                        </label>
                      </div>
                      <div className="milestone-fields">
                        <input
                          type="date"
                          className="input"
                          aria-label={`${label} 날짜`}
                          value={m.date ?? ''}
                          onChange={(e) => setMilestone(key, { date: e.target.value || null })}
                        />
                        <input
                          className="input"
                          aria-label={`${label} 메모`}
                          placeholder="메모"
                          value={m.memo}
                          onChange={(e) => setMilestone(key, { memo: e.target.value })}
                        />
                      </div>
                    </li>
                  );
                })}
              </ol>
            </fieldset>
          </div>

          <footer className="drawer-footer">
            {error && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}
            {onDelete && (
              <button type="button" className="btn btn-danger" onClick={onDelete}>
                삭제
              </button>
            )}
            <span className="spacer" />
            <button type="button" className="btn btn-ghost" onClick={onClose}>
              취소
            </button>
            <button type="submit" className="btn btn-primary">
              저장
            </button>
          </footer>
        </form>
      </aside>
    </div>
  );
}
