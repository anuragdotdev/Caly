import { useCallback, useEffect, useState } from 'react';
import { getDSA } from '../features/dsa/api';
import { DSA_KEY, emptyDSA } from '../features/dsa/store';

export function useDSAProblems() {
  const [data, setData] = useState(emptyDSA);
  const [error, setError] = useState('');
  const refresh = useCallback(async () => {
    try { setData(await getDSA()); setError(''); }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'Unable to load DSA problems'); }
  }, []);
  useEffect(() => {
    void refresh();
    if (typeof chrome === 'undefined' || !chrome.storage?.onChanged) return;
    const handler = (changes: Record<string, chrome.storage.StorageChange>, area: string) => {
      if (area === 'local' && DSA_KEY in changes) void refresh();
    };
    chrome.storage.onChanged.addListener(handler);
    return () => chrome.storage.onChanged.removeListener(handler);
  }, [refresh]);
  return { data, error, refresh };
}
