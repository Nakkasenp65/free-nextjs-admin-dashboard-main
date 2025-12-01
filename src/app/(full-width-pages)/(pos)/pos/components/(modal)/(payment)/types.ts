import { VatCalculationMode } from "../../../types/Receipt";

export type PaymentMethod = "cash" | "transfer" | "online" | "card" | "credit" | "app" | "mixed" | "promptpay";

export interface Payment {
  method: string;
  amount: number;
  details?: Record<string, unknown>;
  note?: string;
}

export interface PaymentSession {
  _id: string;
  employeeId: string;
  taxSettings: {
    vatMode: VatCalculationMode;
    vatPercent: number;
    withholdingTaxVatMode: "pre-vat" | "post-vat" | "off";
    withholdingTaxPercent: number;
    isInvoice?: boolean;
  };
  summary: {
    subtotal: number;
    discount: number;
    priceBeforeVat: number;
    vatAmount: number;
    whtAmount: number;
    grandTotal: number;
    totalPaid: number;
    remaining: number;
  };
  transactions?: {
    _id: string;
    method: string;
    amount: number;
    status: string;
    timestamp: string;
    [key: string]: unknown;
  }[];
  updatedAt?: string;
}

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  cash: "เงินสด",
  transfer: "โอนชำระผ่านธนาคาร",
  online: "ชำระเงินออนไลน์",
  card: "ชำระด้วยบัตร",
  credit: "ลงบิลเชื่อ",
  app: "ชำระผ่านแอปพลิเคชัน",
  mixed: "ชำระเงินแบบผสม",
  promptpay: "พร้อมเพย์",
};
