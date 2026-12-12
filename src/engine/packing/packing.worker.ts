/// <reference lib="webworker" />
/**
 * Web Worker entry: runs the packing engine off the main thread so the UI stays at 60 fps.
 * The UI talks to it only through hooks/usePackingWorker.ts (Comlink).
 */
import * as Comlink from 'comlink';
import { planLoad, type PlanRequest, type PlanResponse } from './index';

const api = {
  plan(req: PlanRequest): PlanResponse {
    return planLoad(req);
  },
};

export type PackingWorkerApi = typeof api;

Comlink.expose(api);
