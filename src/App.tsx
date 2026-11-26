import { useMemo, useState, useSyncExternalStore } from 'react';
import { emptyDraft, toDraft, uploadDateOf, type Campaign, type CampaignDraft } from './domain/campaign';
import { EMPTY_FILTER, isFilterActive, matchesFilter, type CampaignFilter } from './domain/filter';
import { buildSampleCampaigns } from './data/sampleData';
import type { CampaignStore } from './storage/campaignStore';
import { CampaignDrawer } from './ui/CampaignDrawer';
import { CampaignTable } from './ui/CampaignTable';
import { Header } from './ui/Header';

/** 열린 상세 패널: 기존 협업(id) 또는 신규('new') */
type DrawerTarget = { kind: 'edit'; id: string } | { kind: 'new' } | null;

/** 업로드 예정일이 가까운 순, 날짜 미정은 뒤로 */
function byUploadDate(a: Campaign, b: Campaign): number {
  const da = uploadDateOf(a);
  const db = uploadDateOf(b);
  if (da === db) return a.createdAt.localeCompare(b.createdAt);
  if (da === null) return 1;
  if (db === null) return -1;
  return da.localeCompare(db);
}

interface AppProps {
  store: CampaignStore;
  /** 삭제·초기화 확인창. 테스트에서 바꿔 끼운다 */
  confirm?: (message: string) => boolean;
}

export function App({ store, confirm = (m) => window.confirm(m) }: AppProps) {
  const { campaigns } = useSyncExternalStore(store.subscribe, store.getState);
  const [filter, setFilter] = useState<CampaignFilter>(EMPTY_FILTER);
  const [drawer, setDrawer] = useState<DrawerTarget>(null);

  const visible = useMemo(
    () => campaigns.filter((c) => matchesFilter(c, filter)).sort(byUploadDate),
    [campaigns, filter],
  );
  const editing = drawer?.kind === 'edit' ? store.getCampaign(drawer.id) : undefined;
  const isFiltered = isFilterActive(filter);

  const save = (draft: CampaignDraft) => {
    if (drawer?.kind === 'edit') store.updateCampaign(drawer.id, draft);
    else store.createCampaign(draft);
    setDrawer(null);
  };

  const remove = (id: string, name: string) => {
    if (!confirm(`'${name}' 협업을 삭제할까요? 되돌릴 수 없습니다.`)) return;
    store.deleteCampaign(id);
    setDrawer(null);
  };

  const seedSample = () => {
    if (campaigns.length > 0 && !confirm('지금 데이터를 모두 지우고 샘플 데이터로 바꿀까요?')) return;
    store.replaceAll(buildSampleCampaigns());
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
            {isFiltered && visible.length === 0 ? (
              <p className="notice">검색·필터 조건에 맞는 협업이 없습니다.</p>
            ) : (
              <div className="list-card">
                <CampaignTable campaigns={visible} onOpen={(id) => setDrawer({ kind: 'edit', id })} />
              </div>
            )}
          </>
        )}
      </main>

      {drawer?.kind === 'new' && (
        <CampaignDrawer campaignId={null} initial={emptyDraft()} onSave={save} onClose={() => setDrawer(null)} />
      )}
      {editing && (
        <CampaignDrawer
          key={editing.id}
          campaignId={editing.id}
          initial={toDraft(editing)}
          onSave={save}
          onDelete={() => remove(editing.id, editing.brandName)}
          onClose={() => setDrawer(null)}
        />
      )}
    </div>
  );
}
