import React from "react";
import { FaExclamationTriangle, FaRedo } from "react-icons/fa";

interface CriticalErrorOverlayProps {
  error: Error | null;
  onRetry: () => void;
  title?: string;
  message?: string;
}

export default function CriticalErrorOverlay({
  error,
  onRetry,
  title = "เกิดข้อผิดพลาดร้ายแรง",
  message = "ไม่สามารถเชื่อมต่อกับระบบได้ กรุณาลองใหม่อีกครั้ง",
}: CriticalErrorOverlayProps) {
  if (!error) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm">
      <div className="flex w-full max-w-md flex-col items-center rounded-xl bg-white p-8 text-center shadow-2xl dark:bg-gray-800">
        <div className="mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-red-100 dark:bg-red-900/30">
          <FaExclamationTriangle className="text-4xl text-red-600 dark:text-red-500" />
        </div>
        
        <h2 className="mb-2 text-2xl font-bold text-gray-900 dark:text-white">
          {title}
        </h2>
        
        <p className="mb-6 text-gray-600 dark:text-gray-300">
          {message}
        </p>
        
        <div className="mb-6 rounded-lg bg-gray-100 p-4 text-left text-sm text-gray-700 dark:bg-gray-900 dark:text-gray-400">
          <p className="font-mono">{error.message}</p>
        </div>

        <button
          onClick={onRetry}
          className="flex items-center gap-2 rounded-lg bg-red-600 px-6 py-3 font-semibold text-white transition-colors hover:bg-red-700 focus:outline-none focus:ring-2 focus:ring-red-500 focus:ring-offset-2 dark:focus:ring-offset-gray-800"
        >
          <FaRedo />
          ลองใหม่อีกครั้ง
        </button>
      </div>
    </div>
  );
}
