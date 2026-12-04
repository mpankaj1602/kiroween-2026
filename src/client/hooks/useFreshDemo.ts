import { useState } from 'react';
import { ApiError } from '../api';
import { COPY } from '../copy';
import { createAndSeedDemo } from '../lib/seedDemo';

/** "Start a fresh demo": a new throwaway vault, then a full page load so the old in-memory key is dropped. */
export function useFreshDemo() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const start = async () => {
    setBusy(true);
    setError(null);
    try {
      await createAndSeedDemo();
      window.location.assign('/');
    } catch (e) {
      setError(e instanceof ApiError ? e.message : COPY.errors.serverError);
      setBusy(false);
    }
  };
  return { busy, error, start };
}
