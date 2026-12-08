import { useCallback, useEffect, useState } from 'react';
import { checklistStore } from '../services/store';

const STORE_EVENT = 'firoza-store-updated';

export function notifyStoreChanged(): void {
  window.dispatchEvent(new Event(STORE_EVENT));
}

export function useStoreRevision(): number {
  const [rev, setRev] = useState(0);

  useEffect(() => {
    const onUpdate = () => setRev((r) => r + 1);
    const onStorage = (e: StorageEvent) => {
      if (!e.key || e.key.startsWith('firoza_')) {
        onUpdate();
      }
    };
    window.addEventListener(STORE_EVENT, onUpdate);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener(STORE_EVENT, onUpdate);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  return rev;
}

export function useStoreAction() {
  return useCallback((fn: () => void) => {
    fn();
    notifyStoreChanged();
  }, []);
}

export { checklistStore };
