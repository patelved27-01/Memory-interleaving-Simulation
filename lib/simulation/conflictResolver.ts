import { EngineState, MemoryRequest } from "@/types/simulation";

interface ResolutionResult {
  served: MemoryRequest[];
  queued: MemoryRequest[];
  conflicts: MemoryRequest[];
  retries: MemoryRequest[];
}

const groupByBank = (requests: MemoryRequest[]) => {
  const map = new Map<number, MemoryRequest[]>();
  for (const req of requests) {
    const bucket = map.get(req.targetBank) ?? [];
    bucket.push(req);
    map.set(req.targetBank, bucket);
  }
  return map;
};

export const resolveConflicts = (state: EngineState, requests: MemoryRequest[]): ResolutionResult => {
  const groups = groupByBank(requests);
  const served: MemoryRequest[] = [];
  const queued: MemoryRequest[] = [];
  const conflicts: MemoryRequest[] = [];
  const retries: MemoryRequest[] = [];

  for (const [, bucket] of groups.entries()) {
    if (bucket.length <= 1) {
      served.push(bucket[0]);
      continue;
    }

    switch (state.config.conflictStrategy) {
      case "stall":
        conflicts.push(...bucket.slice(1));
        served.push(bucket[0]);
        break;
      case "queue":
        served.push(bucket[0]);
        queued.push(...bucket.slice(1));
        break;
      case "reorder":
        served.push(bucket[0]);
        queued.push(...bucket.slice(1).sort((a, b) => a.address - b.address));
        break;
      case "retry":
        served.push(bucket[0]);
        retries.push(...bucket.slice(1));
        break;
      case "parallel": {
        const capacity = state.config.hbmMode ? 2 : 1;
        served.push(...bucket.slice(0, capacity));
        if (bucket.length > capacity) {
          queued.push(...bucket.slice(capacity));
        }
        break;
      }
      default:
        served.push(bucket[0]);
        conflicts.push(...bucket.slice(1));
        break;
    }
  }

  return { served, queued, conflicts, retries };
};
