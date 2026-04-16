import { RuntimeMetrics } from "@/types/simulation";

export const computeMetrics = (args: {
  completedThisTick: number;
  conflictsThisTick: number;
  totalRequests: number;
  completedLatencies: number[];
  tickDurationMs: number;
  bankUtilizationTicks: number;
  maxUtilizationTicks: number;
  queueLength: number;
  stalledRequests: number;
  activeBanks: number;
  readCompleted: number;
  writeCompleted: number;
}): RuntimeMetrics => {
  const averageLatency =
    args.completedLatencies.length === 0
      ? 0
      : args.completedLatencies.reduce((sum, value) => sum + value, 0) / args.completedLatencies.length;

  return {
    throughput: args.completedThisTick,
    averageLatency,
    latencyMs: averageLatency * args.tickDurationMs,
    conflictRate: args.totalRequests === 0 ? 0 : args.conflictsThisTick / args.totalRequests,
    bankUtilization: args.maxUtilizationTicks === 0 ? 0 : args.bankUtilizationTicks / args.maxUtilizationTicks,
    queueLength: args.queueLength,
    completedRequests: args.completedLatencies.length,
    readCompleted: args.readCompleted,
    writeCompleted: args.writeCompleted,
    stalledRequests: args.stalledRequests,
    activeBanks: args.activeBanks
  };
};
