import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  deriveStatus,
  MILESTONE_KEYS,
  MILESTONE_LABELS,
  milestonesForStatus,
  CONTENT_FORMATS,
  CONTENT_FORMAT_LABELS,
  PLATFORMS,
  PLATFORM_LABELS,
  STATUSES,
  STATUS_LABELS,
  TAX_TYPES,
  TAX_TYPE_LABELS,
  ValidationError,
  type CampaignDraft,
  type ContentFormat,
  type Expense,
  type ExpenseInput,
  type Milestone,
  type MilestoneKey,
  type Milestones,
  type Platform,
  type Status,
  type TaxType,
} from '../domain/campaign';
import { PAYMENT_STATUS_LABELS, settle, sumAmounts } from '../domain/settlement';
import { fillPaymentDateOnUpload } from '../domain/settlementCheck';
import { ExpenseSection } from './ExpenseSection';
import { formatDate, formatWon, parseAmount } from './format';

interface CampaignDrawerProps {
  /** 새 협업이면 null */
  campaignId: string | null;
  initial: CampaignDraft;
  onSave: (draft: CampaignDraft) => void;
  onDelete?: () => void;
  onClose: () => void;
  /** 이 협업 건에 귀속된 지출 (신규면 빈 배열) */
  expenses: Expense[];
  /** 기존 건일 때만: 지출 추가·삭제는 저장 버튼과 상관없이 바로 반영 */
  onAddExpense?: (input: ExpenseInput) => void;
  onDeleteExpense?: (expense: Expense) => void;
  today: string;
}

/** 브랜드 상세: 기본 정보 + 5단계 핵심 일정 입력·수정·조회 */
export function CampaignDrawer({
  campaignId,
  initial,
  onSave,
  onDelete,
  onClose,
  expenses,
  onAddExpense,
  onDeleteExpense,
  today,
}: CampaignDrawerProps) {
  const [draft, setDraft] = useState<CampaignDraft>(initial);
  const [error, setError] = useState<string | null>(null);
  /** 업로드 완료로 대금 지급일을 자동으로 채웠으면 그 날짜 */
  const [autoPaymentDate, setAutoPaymentDate] = useState<string | null>(null);
  const firstFieldRef = useRef<HTMLInputElement>(null);
  const isNew = campaignId === null;
  const status = deriveStatus(draft.milestones);
  const money = settle(draft.rate, draft.paidAmount, sumAmounts(expenses));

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

  /** 일정을 바꾼다. 업로드가 완료로 바뀌고 대금 지급일이 비어 있으면 기본 지급일을 채운다 */
  const updateMilestones = (next: Milestones) => {
    const filled = fillPaymentDateOnUpload(draft.milestones, next, today);
    if (filled !== next) setAutoPaymentDate(filled.payment.date);
    set('milestones', filled);
  };

  const setMilestone = (key: MilestoneKey, patch: Partial<Milestone>) =>
    updateMilestones({ ...draft.milestones, [key]: { ...draft.milestones[key], ...patch } });

  const togglePlatform = (p: Platform) =>
    set('platforms', draft.platforms.includes(p) ? draft.platforms.filter((x) => x !== p) : [...draft.platforms, p]);

  const toggleFormat = (f: ContentFormat) =>
    set('formats', draft.formats.includes(f) ? draft.formats.filter((x) => x !== f) : [...draft.formats, f]);

  const changeStatus = (next: Status) => updateMilestones(milestonesForStatus(draft.milestones, next));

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
                  <span>단가 · 합의 금액 (원)</span>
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

              <div className="field">
                <span>콘텐츠 형식</span>
                <div className="tag-picker" role="group" aria-label="콘텐츠 형식">
                  {CONTENT_FORMATS.map((f) => (
                    <button
                      key={f}
                      type="button"
                      aria-pressed={draft.formats.includes(f)}
                      className={`tag tag-format ${draft.formats.includes(f) ? 'selected' : ''}`}
                      onClick={() => toggleFormat(f)}
                    >
                      {CONTENT_FORMAT_LABELS[f]}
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
              {autoPaymentDate !== null && draft.milestones.payment.date === autoPaymentDate && (
                <p className="muted payment-auto" role="status">
                  업로드 완료로 대금 지급일을 {formatDate(autoPaymentDate)}(다음 달 말일)로 채웠어요. 정산 확인 목록에서 챙길 수 있어요.
                </p>
              )}
            </fieldset>

            <fieldset className="field-group">
              <legend>정산</legend>
              <div className="field-row">
                <label className="field">
                  <span>과세/정산 구분</span>
                  <select
                    className="input"
                    value={draft.taxType}
                    onChange={(e) => set('taxType', e.target.value as TaxType)}
                  >
                    {TAX_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {TAX_TYPE_LABELS[t]}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="field">
                  <span>입금일</span>
                  <input
                    type="date"
                    className="input"
                    value={draft.paidAt ?? ''}
                    onChange={(e) => set('paidAt', e.target.value || null)}
                  />
                </label>
              </div>
              <label className="field">
                <span>실입금액 (원)</span>
                <input
                  className="input num"
                  inputMode="numeric"
                  placeholder="입금 전이면 비워 두세요"
                  value={draft.paidAmount === 0 ? '' : draft.paidAmount.toLocaleString('ko-KR')}
                  onChange={(e) => set('paidAmount', parseAmount(e.target.value))}
                />
              </label>

              {draft.milestones.payment.done && money.unpaid > 0 && (
                <p className="payment-warn" role="note">
                  대금 지급을 완료로 체크했지만 미입금 잔액이 {formatWon(money.unpaid)} 남아 있어요. 실입금액을 확인해 주세요.
                </p>
              )}
              <dl className="money-summary" aria-label="정산 요약">
                <div>
                  <dt>입금 상태</dt>
                  <dd>
                    <span className={`pay-pill pay-${money.status}`}>{PAYMENT_STATUS_LABELS[money.status]}</span>
                  </dd>
                </div>
                <div>
                  <dt>미입금 잔액</dt>
                  <dd className={money.unpaid > 0 ? 'warn' : ''}>{formatWon(money.unpaid)}</dd>
                </div>
                <div>
                  <dt>지출 합계</dt>
                  <dd>{formatWon(money.expenses)}</dd>
                </div>
                <div>
                  <dt>순수익 (입금 기준)</dt>
                  <dd>{formatWon(money.net)}</dd>
                </div>
                <div>
                  <dt>예상 순수익 (전액 입금 시)</dt>
                  <dd>{formatWon(money.expectedNet)}</dd>
                </div>
              </dl>
            </fieldset>

            <fieldset className="field-group">
              <legend>지출</legend>
              {onAddExpense && onDeleteExpense ? (
                <ExpenseSection expenses={expenses} onAdd={onAddExpense} onDelete={onDeleteExpense} today={today} />
              ) : (
                <p className="muted">협업을 저장한 뒤 지출을 추가할 수 있어요.</p>
              )}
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
