// src/app/(full-width-pages)/(pos)/pos/hooks/usePayment.ts

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import axios from "axios";
import { PaymentSession } from "../components/(modal)/(payment)/types";

const API_ROUTE = process.env.NEXT_PUBLIC_POS_API_ROUTE;

// MARK: - API Interfaces

/**
 * Payment method allowed by the API
 */
export type PaymentMethodType = "CASH" | "PROMPTPAY" | "CARD" | "TRANSFER" | "ONLINE";

/**
 * Structure for a single payment item in the request
 */
export interface PaymentRequestItem {
  method: string | PaymentMethodType;
  amount: number;
  transactionId?: string; // If present, indicates an update
  _id?: string; // Alias for transactionId for confirmation
  tendered?: number;
}

/**
 * The Payload expected by POST /add-payment
 */
export interface AddPaymentPayload {
  employeeId: string;
  payments: PaymentRequestItem[];
}

// MARK: - Domain Interfaces (Response Data)

export interface PaymentTransaction {
  _id: string;
  method: string;
  amount: number;
  status: string; // e.g., "PENDING", "SUCCESS"
  timestamp: string;
  [key: string]: unknown;
}

// MARK: - API Functions

/**
 * Fetches the current payment session.
 * Replaced the mock with actual Axios call to ensure sync with server state.
 */
const fetchPosPayment = async (employeeId?: string): Promise<PaymentSession | null> => {
  if (!API_ROUTE) throw new Error("API route not defined");

  // Assuming a standard GET endpoint exists to retrieve the current session
  // You may need to adjust the URL '/get-payment-session' to match your actual backend GET route
  const { data } = await axios.get<PaymentSession>(`${API_ROUTE}/get-payment`, {
    params: { employeeId },
  });

  return data;
};

/**
 * Adds one or more payments to the database.
 */
const addPayment = async (payload: AddPaymentPayload): Promise<PaymentTransaction> => {
  if (!API_ROUTE) throw new Error("API route not defined");

  const isUpdate = payload.payments.some(p => p.transactionId || p._id);
  console.log(`[usePayment] ${isUpdate ? "UPDATE-PAYMENT" : "ADD-PAYMENT"} Request:`, {
    url: `${API_ROUTE}/add-payment`,
    payload
  });

  // Calls the specific route requested
  const { data } = await axios.post<PaymentTransaction>(`${API_ROUTE}/add-payment`, payload);
  
  console.log(`[usePayment] ${isUpdate ? "UPDATE-PAYMENT" : "ADD-PAYMENT"} Response:`, data);
  return data;
};

// MARK: - Hook

export const usePayment = (employeeId?: string) => {
  const queryClient = useQueryClient();
  const QUERY_KEY = ["pos", "payment", employeeId];

  // 1. Query: Get Current Session Status
  const paymentQuery = useQuery({
    queryKey: QUERY_KEY,
    queryFn: () => fetchPosPayment(employeeId),
    staleTime: 0, // Always fetch fresh data when mounting or invalidating
    refetchOnWindowFocus: false,
    retry: 1,
  });

  // 2. Mutation: Add Payment
  const addPaymentMutation = useMutation({
    mutationFn: addPayment,
    onSuccess: (updatedSession) => {
      // Option A: Update cache immediately with response data
      queryClient.setQueryData(QUERY_KEY, updatedSession);

      // Option B: Invalidate to trigger a refetch (Safety net)
      queryClient.invalidateQueries({ queryKey: ["pos", "payment"] });
    },
    onError: (error: unknown) => {
      console.error("Failed to add payment:", error);
      // You might want to handle error toasts here or in the UI component
    },
  });

  return {
    // Data
    paymentSession: paymentQuery.data || null,

    // Query States
    isLoadingSession: paymentQuery.isLoading,
    isSessionError: paymentQuery.isError,
    refetchSession: paymentQuery.refetch,

    // Mutation
    addPayment: addPaymentMutation.mutate,
    addPaymentAsync: addPaymentMutation.mutateAsync,

    // Mutation States
    isAddingPayment: addPaymentMutation.isPending,
    addPaymentError: addPaymentMutation.error,

    // Error States
    sessionError: paymentQuery.error,
  };
};
