import { SystemEventCode } from "@/types/simulation";

interface NarrationContext {
  bankId?: number;
  address?: number;
  strategy?: string;
  conflictStrategy?: string;
  hbmMode?: boolean;
}

export const explainEvent = (code: SystemEventCode, context: NarrationContext = {}): string => {
  switch (code) {
    case "SYSTEM_SETUP_START":
      return "The system is starting. Parts will appear one by one.";
    case "CPU_READY":
      return "CPU is ready. It will create data requests.";
    case "CONTROLLER_READY":
      return "Memory controller is ready. It sends each request to the correct bank.";
    case "BUFFER_READY":
      return "Queue buffer is ready. Extra requests wait here when banks are busy.";
    case "BANKS_READY":
      return context.hbmMode
        ? "Memory banks are ready. HBM mode allows more work in parallel."
        : "Memory banks are ready to receive requests.";
    case "SIMULATION_START":
      return "Setup is complete. Data flow starts now.";
    case "REQUEST_CREATED":
      return "The CPU is creating a memory request.";
    case "REQUEST_TYPE_ASSIGNED":
      return "This is a read or write operation. The path will change based on type.";
    case "REQUEST_MAPPED":
      return `This request is being sent to memory Bank ${context.bankId ?? "?"}.`;
    case "BANK_PROCESSING":
      return "The memory bank is now processing this request internally.";
    case "DATA_STORED":
      return "Data has been written into the selected memory cell.";
    case "DATA_RETURNED":
      return "Data is being read from memory and sent back to the CPU.";
    case "CONFLICT_DETECTED":
      return "Two requests tried to use the same memory bank at the same time.";
    case "REQUEST_COMPLETED":
      return "The full memory transaction has completed.";
    case "SIMULATION_ENDING":
      return "Simulation complete. Preparing a final performance summary.";
    case "SUMMARY_READY":
      return "Summary is ready. Review latency, throughput, conflicts, and utilization.";
    default:
      return "The simulation is running.";
  }
};
