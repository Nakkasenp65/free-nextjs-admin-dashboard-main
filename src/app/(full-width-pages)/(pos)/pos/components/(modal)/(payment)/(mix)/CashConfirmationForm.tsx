"use client";
import React, { useState, useEffect } from "react";
import Button from "@/components/ui/button/Button";
import { FaBackspace, FaCheckCircle } from "react-icons/fa";

interface CashConfirmationFormProps {
  amountToPay: number;
  onConfirm: (tenderedAmount: number) => void;
}

export default function CashConfirmationForm({ amountToPay, onConfirm }: CashConfirmationFormProps) {
  const [tenderedAmount, setTenderedAmount] = useState<string>("");
  const [change, setChange] = useState<number>(0);

  useEffect(() => {
    const tendered = parseFloat(tenderedAmount);
    if (!isNaN(tendered) && tendered >= amountToPay) {
      setChange(tendered - amountToPay);
    } else {
      setChange(0);
    }
  }, [tenderedAmount, amountToPay]);

  const handleNumPadClick = (value: string) => {
    if (value === "C") {
      setTenderedAmount("");
    } else if (value === "backspace") {
      setTenderedAmount((prev) => prev.slice(0, -1));
    } else if (value === ".") {
      if (!tenderedAmount.includes(".")) {
        setTenderedAmount((prev) => prev + ".");
      }
    } else if (["100", "500", "1000"].includes(value)) {
      // Add amount logic
      const current = parseFloat(tenderedAmount) || 0;
      setTenderedAmount((current + parseInt(value)).toString());
    } else {
      setTenderedAmount((prev) => prev + value);
    }
  };

  const handleExactAmount = () => {
    setTenderedAmount(amountToPay.toString());
  };

  const isValid = !isNaN(parseFloat(tenderedAmount)) && parseFloat(tenderedAmount) >= amountToPay;

  return (
    <div className="flex w-full flex-col gap-4 p-4 md:flex-row">
      {/* Left Side: Display & Inputs */}
      <div className="flex flex-1 flex-col gap-4">
        <div className="rounded-2xl bg-blue-50 p-4 text-center dark:bg-blue-900/20">
          <p className="text-sm text-gray-500 dark:text-gray-400">ยอดที่ต้องชำระ</p>
          <p className="text-3xl font-bold text-blue-600 dark:text-blue-400">฿{amountToPay.toFixed(2)}</p>
        </div>

        <div>
          <label className="mb-1 block text-sm font-semibold text-gray-700 dark:text-gray-300">รับเงินมา (บาท)</label>
          <div className="relative">
            <input
              type="text"
              value={tenderedAmount}
              readOnly
              className="w-full rounded-xl border border-gray-300 bg-white px-4 py-3 text-right text-2xl font-bold text-gray-800 focus:border-blue-500 focus:ring-2 focus:ring-blue-500 dark:border-gray-600 dark:bg-gray-800 dark:text-white"
              placeholder="0.00"
            />
            <div className="absolute top-1/2 left-4 -translate-y-1/2 text-gray-400">฿</div>
          </div>
        </div>

        <div className="rounded-xl border border-gray-200 bg-gray-50 p-3 dark:border-gray-700 dark:bg-gray-800/50">
          <div className="flex justify-between">
            <span className="text-gray-600 dark:text-gray-400">เงินทอน</span>
            <span className={`text-xl font-bold ${change > 0 ? "text-green-600" : "text-gray-800 dark:text-white"}`}>
              ฿{change.toFixed(2)}
            </span>
          </div>
        </div>

        <Button
          onClick={() => onConfirm(parseFloat(tenderedAmount))}
          disabled={!isValid}
          className={`mt-auto h-14 w-full text-lg font-bold shadow-lg transition-all ${
            isValid
              ? "bg-green-600 hover:bg-green-700 hover:shadow-xl"
              : "cursor-not-allowed bg-gray-300 text-gray-500 dark:bg-gray-700 dark:text-gray-500"
          }`}
        >
          <FaCheckCircle className="mr-2" /> ยืนยันการรับเงิน
        </Button>
      </div>

      {/* Right Side: Numpad */}
      <div className="flex w-full flex-col gap-2 md:w-64">
        {/* Quick Pay Buttons */}
        <div className="grid grid-cols-2 gap-2">
          <Button
            variant="outline"
            onClick={handleExactAmount}
            className="h-12 border-blue-200 bg-blue-50 text-sm font-bold text-blue-700 hover:bg-blue-100 dark:border-blue-800 dark:bg-blue-900/30 dark:text-blue-300"
          >
            พอดี ({amountToPay})
          </Button>
          <Button
            variant="outline"
            onClick={() => handleNumPadClick("100")}
            className="h-12 border-gray-200 bg-white text-sm font-bold text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-800 dark:text-white"
          >
            +100
          </Button>
          <Button
            variant="outline"
            onClick={() => handleNumPadClick("500")}
            className="h-12 border-gray-200 bg-white text-sm font-bold text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-800 dark:text-white"
          >
            +500
          </Button>
          <Button
            variant="outline"
            onClick={() => handleNumPadClick("1000")}
            className="h-12 border-gray-200 bg-white text-sm font-bold text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-800 dark:text-white"
          >
            +1000
          </Button>
        </div>

        <div className="grid grid-cols-3 gap-2">
          {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((num) => (
            <button
              key={num}
              onClick={() => handleNumPadClick(num.toString())}
              className="flex h-14 items-center justify-center rounded-xl bg-white text-xl font-bold text-gray-700 shadow-sm transition-all hover:bg-gray-50 active:scale-95 dark:bg-gray-800 dark:text-white dark:hover:bg-gray-700"
            >
              {num}
            </button>
          ))}
          <button
            onClick={() => handleNumPadClick(".")}
            className="flex h-14 items-center justify-center rounded-xl bg-white text-xl font-bold text-gray-700 shadow-sm transition-all hover:bg-gray-50 active:scale-95 dark:bg-gray-800 dark:text-white dark:hover:bg-gray-700"
          >
            .
          </button>
          <button
            onClick={() => handleNumPadClick("0")}
            className="flex h-14 items-center justify-center rounded-xl bg-white text-xl font-bold text-gray-700 shadow-sm transition-all hover:bg-gray-50 active:scale-95 dark:bg-gray-800 dark:text-white dark:hover:bg-gray-700"
          >
            0
          </button>
          <button
            onClick={() => handleNumPadClick("backspace")}
            className="flex h-14 items-center justify-center rounded-xl bg-red-50 text-red-500 shadow-sm transition-all hover:bg-red-100 active:scale-95 dark:bg-red-900/20 dark:hover:bg-red-900/30"
          >
            <FaBackspace />
          </button>
        </div>
      </div>
    </div>
  );
}
