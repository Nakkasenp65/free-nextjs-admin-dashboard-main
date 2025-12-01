// hooks/usePosHistory.ts

import { useState, useCallback } from "react";
import { PosHistoryItem, PosHistoryResponse, Pagination } from "../types/Pos";
import axios from "axios";

interface UsePosHistoryReturn {
  history: PosHistoryItem[];
  pagination: Pagination | null;
  isLoading: boolean;
  error: string | null;
  fetchHistory: (page: number, limit: number, employeeId: string) => Promise<void>;
  fetchHistoryById: (id: string) => Promise<PosHistoryItem | null>;
  // Updated to accept Partial<PosHistoryItem> for flexible updates
  updateHistory: (id: string, payload: Partial<PosHistoryItem>) => Promise<unknown>;
}

export const usePosHistory = (): UsePosHistoryReturn => {
  const [history, setHistory] = useState<PosHistoryItem[]>([]);
  const [pagination, setPagination] = useState<Pagination | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const API_ROUTE = process.env.NEXT_PUBLIC_POS_API_ROUTE;

  const fetchHistory = useCallback(
    async (page: number, limit: number, employeeId: string) => {
      setIsLoading(true);
      setError(null);
      try {
        if (!API_ROUTE) throw new Error("API route not defined");

        const response = await axios.get<PosHistoryResponse>(`${API_ROUTE}/history`, {
          params: {
            page,
            limit,
            employeeId,
          },
        });

        if (response.data && response.data.data) {
          setHistory(response.data.data);
          setPagination(response.data.pagination);
        } else {
          setHistory([]);
          setPagination(null);
        }
      } catch (err) {
        console.error("Failed to fetch history:", err);
        setError(err instanceof Error ? err.message : "Failed to fetch history");
        setHistory([]);
      } finally {
        setIsLoading(false);
      }
    },
    [API_ROUTE],
  );

  const fetchHistoryById = useCallback(async () => {
    // Placeholder if you implement single item fetch later
    return null;
  }, []);

  const updateHistory = useCallback(
    async (id: string, payload: Partial<PosHistoryItem>) => {
      setIsLoading(true);
      setError(null);
      try {
        if (!API_ROUTE) throw new Error("API route not defined");

        // Send PATCH request with the partial payload
        const response = await axios.patch(`${API_ROUTE}/history/${id}`, payload);

        // Optionally update local state if needed, or let the caller refetch
        return response.data;
      } catch (err) {
        console.error("Failed to update history:", err);
        setError(err instanceof Error ? err.message : "Failed to update history");
        throw err;
      } finally {
        setIsLoading(false);
      }
    },
    [API_ROUTE],
  );

  return {
    history,
    pagination,
    isLoading,
    error,
    fetchHistory,
    fetchHistoryById,
    updateHistory,
  };
};
