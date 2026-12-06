import { useEffect } from 'react';
import type { Expense, ExpenseInput } from '../domain/campaign';
import { ExpenseSection } from './ExpenseSection';

interface OperatingExpensesDrawerProps {
  expenses: Expense[];
  onAdd: (input: ExpenseInput) => void;
  onDelete: (expense: Expense) => void;
  onClose: () => void;
  today: string;
}

/** 어느 협업 건에도 귀속되지 않는 일반 운영비 */
export function OperatingExpensesDrawer({ expenses, onAdd, onDelete, onClose, today }: OperatingExpensesDrawerProps) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="drawer-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <aside className="drawer" role="dialog" aria-modal="true" aria-labelledby="op-title">
        <div className="drawer-form">
          <header className="drawer-header">
            <h2 id="op-title">운영비</h2>
            <button type="button" className="btn btn-ghost" aria-label="닫기" onClick={onClose}>
              ✕
            </button>
          </header>
          <div className="drawer-body">
            <p className="muted">
              장비 대여·구독료처럼 특정 협업에 묶이지 않는 지출을 기록합니다. 전체 순수익 계산에 포함됩니다.
            </p>
            <ExpenseSection expenses={expenses} onAdd={onAdd} onDelete={onDelete} today={today} />
          </div>
        </div>
      </aside>
    </div>
  );
}
