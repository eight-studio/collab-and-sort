import { useState, type KeyboardEvent } from 'react';
import {
  EXPENSE_CATEGORIES,
  EXPENSE_CATEGORY_LABELS,
  ValidationError,
  type Expense,
  type ExpenseCategory,
  type ExpenseInput,
} from '../domain/campaign';
import { sumAmounts } from '../domain/settlement';
import { formatDate, formatWon, parseAmount } from './format';

interface ExpenseSectionProps {
  expenses: Expense[];
  onAdd: (input: ExpenseInput) => void;
  onDelete: (expense: Expense) => void;
  /** 오늘 날짜 'YYYY-MM-DD' (테스트에서 고정) */
  today: string;
}

/** 지출 목록 + 추가 폼. 추가·삭제는 바로 저장된다 */
export function ExpenseSection({ expenses, onAdd, onDelete, today }: ExpenseSectionProps) {
  const [category, setCategory] = useState<ExpenseCategory>('props');
  const [amount, setAmount] = useState(0);
  const [spentAt, setSpentAt] = useState(today);
  const [memo, setMemo] = useState('');
  const [error, setError] = useState<string | null>(null);

  const sorted = [...expenses].sort((a, b) => b.spentAt.localeCompare(a.spentAt));

  const add = () => {
    if (amount <= 0) {
      setError('금액을 입력해 주세요');
      return;
    }
    try {
      onAdd({ category, amount, spentAt, memo });
      setAmount(0);
      setMemo('');
      setError(null);
    } catch (err) {
      if (err instanceof ValidationError) setError(err.message.replace(/^[\w.]+: /, ''));
      else throw err;
    }
  };

  // Enter로 바깥 저장 폼이 제출되지 않게 막고 지출 추가로 처리
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Enter' && (e.target as HTMLElement).tagName === 'INPUT') {
      e.preventDefault();
      add();
    }
  };

  return (
    <div className="expenses">
      {sorted.length === 0 ? (
        <p className="muted expense-empty">기록된 지출이 없습니다.</p>
      ) : (
        <ul className="expense-list" aria-label="지출 목록">
          {sorted.map((x) => (
            <li key={x.id}>
              <span className="expense-cat">{EXPENSE_CATEGORY_LABELS[x.category]}</span>
              <span className="expense-memo">{x.memo || <span className="muted">—</span>}</span>
              <span className="expense-date">{formatDate(x.spentAt)}</span>
              <span className="expense-amount num">{formatWon(x.amount)}</span>
              <button
                type="button"
                className="btn btn-ghost btn-icon"
                aria-label={`${EXPENSE_CATEGORY_LABELS[x.category]} ${formatWon(x.amount)} 지출 삭제`}
                onClick={() => onDelete(x)}
              >
                ✕
              </button>
            </li>
          ))}
        </ul>
      )}
      <p className="expense-total">
        지출 합계 <strong>{formatWon(sumAmounts(expenses))}</strong>
      </p>

      {/* 상세 드로어의 저장 폼 안에 들어가므로 form 대신 div + 버튼 클릭으로 처리 */}
      <div className="expense-form" role="group" aria-label="지출 추가" onKeyDown={onKeyDown}>
        <select
          className="input"
          aria-label="지출 항목"
          value={category}
          onChange={(e) => setCategory(e.target.value as ExpenseCategory)}
        >
          {EXPENSE_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {EXPENSE_CATEGORY_LABELS[c]}
            </option>
          ))}
        </select>
        <input
          className="input num"
          inputMode="numeric"
          aria-label="지출 금액"
          placeholder="금액"
          value={amount === 0 ? '' : amount.toLocaleString('ko-KR')}
          onChange={(e) => setAmount(parseAmount(e.target.value))}
        />
        <input
          type="date"
          className="input"
          aria-label="지출일"
          value={spentAt}
          onChange={(e) => setSpentAt(e.target.value)}
        />
        <input
          className="input"
          aria-label="지출 메모"
          placeholder="메모"
          value={memo}
          onChange={(e) => setMemo(e.target.value)}
        />
        <button type="button" className="btn" onClick={add}>
          지출 추가
        </button>
      </div>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
