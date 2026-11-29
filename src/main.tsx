import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { CampaignStore, MemoryStorage, type StorageLike } from './storage/campaignStore';
import './index.css';

/** localStorage를 못 쓰는 환경(시크릿 모드 제한 등)에서는 메모리에만 저장 */
function pickStorage(): StorageLike {
  try {
    const probe = '__collab_and_sort_probe__';
    window.localStorage.setItem(probe, '1');
    window.localStorage.removeItem(probe);
    return window.localStorage;
  } catch {
    return new MemoryStorage();
  }
}

const store = new CampaignStore(pickStorage());

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App store={store} />
  </StrictMode>,
);
