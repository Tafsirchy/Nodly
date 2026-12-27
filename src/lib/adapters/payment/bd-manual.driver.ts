import type { PaymentMethod } from "@prisma/client";

export type BdManualMethod = "BKASH" | "NAGAD" | "BANK_TRANSFER";

export interface BdAccountDetail {
  accountTitle: string;
  accountNumber: string;
  branchOrType: string;
  instructions?: string;
}

export interface WorkspacePaymentSettings {
  bkash?: BdAccountDetail;
  nagad?: BdAccountDetail;
  bank?: BdAccountDetail;
}

export interface BdPaymentInstruction {
  method: BdManualMethod;
  label: string;
  accountTitle: string;
  accountNumber: string;
  branchOrType: string;
  instructions: string;
}

const FALLBACK_BD_METHODS: Record<BdManualMethod, BdPaymentInstruction> = {
  BKASH: {
    method: "BKASH",
    label: "bKash Merchant / Send Money",
    accountTitle: "Agency Payment Account",
    accountNumber: "Not configured — set in Settings",
    branchOrType: "Merchant Account (Payment)",
    instructions:
      "Send the exact BDT amount via bKash App -> Payment, then enter your TrxID and attach a screenshot for 1-click verification.",
  },
  NAGAD: {
    method: "NAGAD",
    label: "Nagad Merchant Payment",
    accountTitle: "Agency Payment Account",
    accountNumber: "Not configured — set in Settings",
    branchOrType: "Merchant Account",
    instructions:
      "Complete payment via Nagad App, then submit your Transaction ID and receipt screenshot below.",
  },
  BANK_TRANSFER: {
    method: "BANK_TRANSFER",
    label: "Bangladesh Bank Transfer (BEFTN / NPSB)",
    accountTitle: "Agency Bank Account",
    accountNumber: "Not configured — set in Settings",
    branchOrType: "Contact agency for bank routing details",
    instructions:
      "Transfer via NPSB/BEFTN/RTGS using your Invoice Number as reference, then upload the deposit slip or confirmation screenshot.",
  },
};

export function parseWorkspacePaymentSettings(
  raw: unknown
): WorkspacePaymentSettings {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return {};
  }
  const obj = raw as Record<string, unknown>;
  const readDetail = (key: string): BdAccountDetail | undefined => {
    const val = obj[key];
    if (!val || typeof val !== "object" || Array.isArray(val)) return undefined;
    const d = val as Record<string, unknown>;
    const accountNumber = typeof d.accountNumber === "string" ? d.accountNumber.trim() : "";
    const accountTitle = typeof d.accountTitle === "string" ? d.accountTitle.trim() : "";
    const branchOrType = typeof d.branchOrType === "string" ? d.branchOrType.trim() : "";
    const instructions = typeof d.instructions === "string" ? d.instructions.trim() : undefined;
    if (!accountNumber && !accountTitle) return undefined;
    return { accountTitle, accountNumber, branchOrType, instructions };
  };

  return {
    bkash: readDetail("bkash"),
    nagad: readDetail("nagad"),
    bank: readDetail("bank"),
  };
}

export const bdManualPaymentDriver = {
  isManualMethod(method: PaymentMethod): method is BdManualMethod {
    return method === "BKASH" || method === "NAGAD" || method === "BANK_TRANSFER";
  },

  getInstructions(
    method: BdManualMethod,
    workspaceSettings?: WorkspacePaymentSettings | unknown
  ): BdPaymentInstruction {
    const fallback = FALLBACK_BD_METHODS[method];
    const parsed = parseWorkspacePaymentSettings(workspaceSettings);
    const custom =
      method === "BKASH"
        ? parsed.bkash
        : method === "NAGAD"
          ? parsed.nagad
          : parsed.bank;

    if (!custom) return fallback;

    return {
      method,
      label: fallback.label,
      accountTitle: custom.accountTitle || fallback.accountTitle,
      accountNumber: custom.accountNumber || fallback.accountNumber,
      branchOrType: custom.branchOrType || fallback.branchOrType,
      instructions: custom.instructions || fallback.instructions,
    };
  },

  getAllInstructions(
    workspaceSettings?: WorkspacePaymentSettings | unknown
  ): Record<BdManualMethod, BdPaymentInstruction> {
    return {
      BKASH: this.getInstructions("BKASH", workspaceSettings),
      NAGAD: this.getInstructions("NAGAD", workspaceSettings),
      BANK_TRANSFER: this.getInstructions("BANK_TRANSFER", workspaceSettings),
    };
  },

  validateTrxId(
    method: BdManualMethod,
    trxId: string
  ): { valid: boolean; error?: string } {
    const cleaned = trxId.trim();
    if (cleaned.length < 6 || cleaned.length > 40) {
      return { valid: false, error: "Transaction ID must be between 6 and 40 characters." };
    }
    if (!/^[A-Za-z0-9-_]+$/.test(cleaned)) {
      return {
        valid: false,
        error: "Transaction ID may only contain letters, numbers, hyphens, and underscores.",
      };
    }
    if (method === "BKASH" && cleaned.length < 8) {
      return {
        valid: false,
        error: "bKash TrxID is typically 10 alphanumeric characters (e.g., BKH89A21XZ).",
      };
    }
    return { valid: true };
  },
};
