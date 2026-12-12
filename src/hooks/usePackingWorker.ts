import * as Comlink from 'comlink';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { PlanRequest, PlanResponse } from '@/engine/packing';
import type { PackingWorkerApi } from '@/engine/packing/packing.worker';

/**
 * Runs packing requests in a Web Worker. One worker per hook instance, terminated on unmount.
 * Requests are serialized; a newer request supersedes the result of an older one.
 */
export function usePackingWorker() {
  const workerRef = useRef<Worker | null>(null);
  const apiRef = useRef<Comlink.Remote<PackingWorkerApi> | null>(null);
  const seq = useRef(0);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const worker = new Worker(new URL('../engine/packing/packing.worker.ts', import.meta.url), {
      type: 'module',
    });
    workerRef.current = worker;
    apiRef.current = Comlink.wrap<PackingWorkerApi>(worker);
    return () => {
      apiRef.current?.[Comlink.releaseProxy]();
      worker.terminate();
      workerRef.current = null;
      apiRef.current = null;
    };
  }, []);

  const plan = useCallback(async (req: PlanRequest): Promise<PlanResponse | null> => {
    const api = apiRef.current;
    if (!api) return null;
    const id = ++seq.current;
    setRunning(true);
    setError(null);
    try {
      const res = await api.plan(req);
      return id === seq.current ? res : null;
    } catch (e) {
      if (id === seq.current) setError(e instanceof Error ? e.message : String(e));
      return null;
    } finally {
      if (id === seq.current) setRunning(false);
    }
  }, []);

  return { plan, running, error };
}
