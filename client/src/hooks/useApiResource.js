import { useCallback, useEffect, useRef, useState } from 'react';
import { getApiErrorMessage } from '../utils/apiError';

export default function useApiResource(fetcher) {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const [completedAttempt, setCompletedAttempt] = useState(-1);

  const fetcherRef = useRef(fetcher);
  const requestIdRef = useRef(0);

  useEffect(() => {
    fetcherRef.current = fetcher;
  }, [fetcher]);

  useEffect(() => {
    const currentRequestId = ++requestIdRef.current;
    let cancelled = false;
    const controller = new AbortController();

    async function run() {
      try {
        const result = await fetcherRef.current({ signal: controller.signal });
        if (cancelled || requestIdRef.current !== currentRequestId) return;
        setData(result ?? null);
        setError(null);
      } catch (loadError) {
        if (cancelled || controller.signal.aborted || requestIdRef.current !== currentRequestId) return;
        setData(null);
        setError(getApiErrorMessage(loadError));
      } finally {
        if (!cancelled && requestIdRef.current === currentRequestId) setCompletedAttempt(attempt);
      }
    }

    run();

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [attempt]);

  const retry = useCallback(() => setAttempt((current) => current + 1), []);

  const safeSetData = useCallback(
    (value) => {
      requestIdRef.current += 1;
      setData(value);
      setError(null);
      setCompletedAttempt(attempt);
    },
    [attempt]
  );

  const settled = attempt === completedAttempt;

  return {
    loading: !settled,
    error: settled ? error : null,
    data: settled ? data : null,
    retry,
    setData: safeSetData,
  };
}
