import { useMutation } from "@tanstack/react-query";
import axios from "axios";

import { StructuredAddress } from "../types/Pos";

const API_ROUTE = process.env.NEXT_PUBLIC_POS_API_ROUTE;

// --- Interfaces ---
export interface ConfirmPaymentPayload {
  sellerId: string;
  paymentDetails: {
    method: string;
    amount: number;
    refNo?: string;
    timestamp?: string;
    transactionId?: string;
  }[];
  customer: {
    customerName: string;
    customerAddress: string | StructuredAddress;
    customerType: string;
    phone: string;
  };
  isTaxInvoice: boolean;
  isMember: boolean;
  customerId: string;
}

export interface ConfirmPaymentResponse {
  message: string;
  status: string;
  transactionId: string;
  documentId: string;
  totalAmount: number;
  sold_products: unknown[];
}

// --- API Function ---
const confirmPayment = async (payload: ConfirmPaymentPayload): Promise<ConfirmPaymentResponse> => {
  if (!API_ROUTE) throw new Error("API route not defined");
  
  console.log("[useConfirmPayment] CONFIRM-PAYMENT Request:", {
    url: `${API_ROUTE}/confirm-payment`,
    payload
  });

  const { data } = await axios.post<ConfirmPaymentResponse>(`${API_ROUTE}/confirm-payment`, payload);
  
  console.log("[useConfirmPayment] CONFIRM-PAYMENT Response:", data);
  return data;
};

// --- Hook ---
export const useConfirmPayment = () => {
  return useMutation({
    mutationFn: confirmPayment,
  });
};
