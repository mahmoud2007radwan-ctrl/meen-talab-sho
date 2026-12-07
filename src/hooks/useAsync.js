import { useCallback, useEffect, useRef, useState } from 'react';

// يجلب البيانات ويتتبع loading وerror وreload.
// يتجاهل الاستجابات القديمة إذا تغيّرت المعاملات قبل وصولها.
export function useAsync(fetcher, deps = []) {
  const [state, setState] = useState({ data: null, error: null, loading: true });
  const requestId = useRef(0);

  const run = useCallback(async () => {
    const id = ++requestId.current;
    setState((prev) => ({ ...prev, loading: true, error: null }));
    try {
      const data = await fetcher();
      if (id === requestId.current) setState({ data, error: null, loading: false });
    } catch (error) {
      if (id === requestId.current) setState({ data: null, error, loading: false });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  useEffect(() => {
    run();
  }, [run]);

  return { ...state, reload: run, setData: (updater) => setState((prev) => ({ ...prev, data: updater(prev.data) })) };
}
