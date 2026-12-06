import { useMemo, useState, useSyncExternalStore } from 'react';
import {
  emptyDraft,
  EXPENSE_CATEGORY_LABELS,
  toDraft,
  type CampaignDraft,
  type Expense,
  type ExpenseInput,
} from './domain/campaign';
import { buildDashboard } from './domain/dashboard';
import { buildCampaignCsv, CSV_BOM, csvFileName } from './domain/csv';
import { EMPTY_FILTER, isFilterActive, matchesFilter, type CampaignFilter } from './domain/filter';
import { buildOverview } from './domain/overview';
import { settlementTotals } from './domain/settlement';
import { buildSettlementChecks, recordPayment, type PaymentRecord } from './domain/settlementCheck';
import { buildSampleCampaigns, buildSampleExpenses } from './data/sampleData';
import type { CampaignStore } from './storage/campaignStore';
import { CampaignDrawer } from './ui/CampaignDrawer';
import { Dashboard } from './ui/Dashboard';
import { downloadTextFile } from './ui/download';
import { FilterBar } from './ui/FilterBar';
import { formatWon, todayIso } from './ui/format';
import { Header } from './ui/Header';
import { OperatingExpensesDrawer } from './ui/OperatingExpensesDrawer';
import { SettlementChecks } from './ui/SettlementChecks';
import { SettlementSummary } from './ui/SettlementSummary';
import { TodayOverview } from './ui/TodayOverview';

/** 열린 패널: 기존 협업(id), 신규, 운영비 */
type DrawerTarget = { kind: 'edit'; id: string } | { kind: 'new' } | { kind: 'operating' } | null;

interface AppProps {
  store: CampaignStore;
  /** 삭제·초기화 확인창. 테스트에서 바꿔 끼운다 */
  confirm?: (message: string) => boolean;
  /** 오늘 'YYYY-MM-DD'. 상단 요약·마감 임박·정산 확인 계산과 입금일·지출일 기본값에 쓴다 */
  today?: string;
  /** 파일 내려받기. 테스트에서 바꿔 끼운다 */
  download?: (fileName: string, content: string) => void;
}

export function App({
  store,
  confirm = (m) => window.confirm(m),
  today = todayIso(),
  download = downloadTextFile,
}: AppProps) {
  const { campaigns, expenses } = useSyncExternalStore(store.subscribe, store.getState);
  const [filter, setFilter] = useState<CampaignFilter>(EMPTY_FILTER);
  const [drawer, setDrawer] = useState<DrawerTarget>(null);

  const sections = useMemo(() => buildDashboard(campaigns, filter), [campaigns, filter]);
  const visible = useMemo(() => campaigns.filter((c) => matchesFilter(c, filter)), [campaigns, filter]);
  const editing = drawer?.kind === 'edit' ? store.getCampaign(drawer.id) : undefined;
  const isFiltered = isFilterActive(filter);
  const totals = useMemo(() => settlementTotals(campaigns, expenses), [campaigns, expenses]);
  const overview = useMemo(() => buildOverview(campaigns, today), [campaigns, today]);
  const checks = useMemo(() => buildSettlementChecks(campaigns, today), [campaigns, today]);

  const addExpense = (campaignId: string | null) => (input: ExpenseInput) =>
    store.createExpense({ ...input, campaignId });

  const deleteExpense = (expense: Expense) => {
    const label = `${EXPENSE_CATEGORY_LABELS[expense.category]} ${formatWon(expense.amount)}`;
    if (!confirm(`'${label}' 지출을 삭제할까요? 되돌릴 수 없습니다.`)) return;
    store.deleteExpense(expense.id);
  };

  /** 지금 조건에 맞는 협업·정산 내역을 CSV로 내려받는다 (엑셀 호환을 위해 BOM 포함) */
  const exportCsv = () => download(csvFileName(today), CSV_BOM + buildCampaignCsv(visible, expenses));

  const save = (draft: CampaignDraft) => {
    if (drawer?.kind === 'edit') store.updateCampaign(drawer.id, draft);
    else store.createCampaign(draft);
    setDrawer(null);
  };

  /** 정산 확인 목록의 입금 처리: 실입금액·입금일 기록, 전액이면 정산 완료 */
  const recordPaymentFor = (id: string, record: PaymentRecord) => {
    const current = store.getCampaign(id);
    if (!current) return;
    store.updateCampaign(id, { ...toDraft(current), ...recordPayment(current, record) });
  };

  const remove = (id: string, name: string) => {
    if (!confirm(`'${name}' 협업을 삭제할까요? 되돌릴 수 없습니다.`)) return;
    store.deleteCampaign(id);
    setDrawer(null);
  };

  const seedSample = () => {
    if (campaigns.length > 0 && !confirm('지금 데이터를 모두 지우고 샘플 데이터로 바꿀까요?')) return;
    store.replaceAll(buildSampleCampaigns(), buildSampleExpenses());
  };

  const reset = () => {
    if (!confirm('저장된 협업 데이터를 모두 지울까요? 되돌릴 수 없습니다.')) return;
    store.reset();
    setFilter(EMPTY_FILTER);
  };

  return (
    <div className="app">
      <Header
        filter={filter}
        onFilterChange={setFilter}
        onAdd={() => setDrawer({ kind: 'new' })}
        onSeedSample={seedSample}
        onReset={reset}
      />

      <main>
        {store.recoveredFromCorruption && (
          <p className="notice" role="status">
            저장된 데이터를 읽지 못해 빈 상태로 시작했습니다. 원본은 브라우저 저장소에 따로 보관해 두었습니다.
          </p>
        )}

        {campaigns.length === 0 ? (
          <div className="empty-state">
            <p className="empty-title">아직 등록된 협업이 없어요</p>
            <p className="muted">신규 협업을 추가하거나, 샘플 데이터로 화면을 먼저 둘러보세요.</p>
            <div className="empty-actions">
              <button type="button" className="btn btn-primary" onClick={() => setDrawer({ kind: 'new' })}>
                + 신규 협업
              </button>
              <button type="button" className="btn btn-ghost" onClick={seedSample}>
                샘플 데이터로 채우기
              </button>
            </div>
          </div>
        ) : (
          <>
            <TodayOverview overview={overview} today={today} onOpen={(id) => setDrawer({ kind: 'edit', id })} />
            <SettlementChecks
              checks={checks}
              today={today}
              onOpen={(id) => setDrawer({ kind: 'edit', id })}
              onRecord={recordPaymentFor}
            />
            <SettlementSummary totals={totals} onOpenOperating={() => setDrawer({ kind: 'operating' })} />
            <FilterBar filter={filter} onFilterChange={setFilter} count={visible.length} onExportCsv={exportCsv} />
            {isFiltered && visible.length === 0 && (
              <p className="notice">검색·필터 조건에 맞는 협업이 없습니다.</p>
            )}
            <Dashboard sections={sections} onOpen={(id) => setDrawer({ kind: 'edit', id })} />
          </>
        )}
      </main>

      {drawer?.kind === 'new' && (
        <CampaignDrawer
          campaignId={null}
          initial={emptyDraft()}
          onSave={save}
          onClose={() => setDrawer(null)}
          expenses={[]}
          today={today}
        />
      )}
      {editing && (
        <CampaignDrawer
          key={editing.id}
          campaignId={editing.id}
          initial={toDraft(editing)}
          onSave={save}
          onDelete={() => remove(editing.id, editing.brandName)}
          onClose={() => setDrawer(null)}
          expenses={expenses.filter((e) => e.campaignId === editing.id)}
          onAddExpense={addExpense(editing.id)}
          onDeleteExpense={deleteExpense}
          today={today}
        />
      )}
      {drawer?.kind === 'operating' && (
        <OperatingExpensesDrawer
          expenses={expenses.filter((e) => e.campaignId === null)}
          onAdd={addExpense(null)}
          onDelete={deleteExpense}
          onClose={() => setDrawer(null)}
          today={today}
        />
      )}
    </div>
  );
}
