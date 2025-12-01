"use client";
import React, { useState, useMemo } from "react";
import Button from "@/components/ui/button/Button";
import { FaTimes, FaSpinner, FaCog } from "react-icons/fa";
// ADD: Import Lucide Icons
import { CheckSquare, Square } from "lucide-react";
import { Discount } from "../../types/Pos";
import { VatCalculationMode } from "../../types/Receipt";
import { AnimatePresence, motion } from "framer-motion";
import TaxConfigurationModal from "./TaxConfigurationModal";

interface SellingSummaryProps {
  subtotal: number;
  total: number;
  appliedDiscounts: Discount[];
  priceAdjustmentDiscounts: Discount[];
  onRemoveDiscount: (discountId: string) => void;
  onOpenPaymentModal: () => void;
  isActionDisabled: boolean;
  hasActiveSession?: boolean;
  isLoading?: boolean;

  // Tax Props
  vatMode: VatCalculationMode;
  setVatMode: (mode: VatCalculationMode) => void;
  vatRate: number;
  setVatRate: (rate: number) => void;
  withholdingTaxPercent: number;
  setWithholdingTaxPercent: (percent: number) => void;
  withholdingTaxVatMode: "pre-vat" | "post-vat";
  setWithholdingTaxVatMode: (mode: "pre-vat" | "post-vat") => void;
  isTaxInvoice: boolean;
  setIsTaxInvoice: (value: boolean) => void;
  isWithholdingTax: boolean;
  setIsWithholdingTax: (value: boolean) => void;
}

export default function SellingSummary({
  subtotal,
  total,
  appliedDiscounts,
  priceAdjustmentDiscounts,
  onRemoveDiscount,
  onOpenPaymentModal,
  isActionDisabled,
  hasActiveSession = false,
  isLoading = false,

  vatMode,
  setVatMode,
  vatRate,
  setVatRate,
  withholdingTaxPercent,
  setWithholdingTaxPercent,
  withholdingTaxVatMode,
  setWithholdingTaxVatMode,
  isTaxInvoice,
  setIsTaxInvoice,
  isWithholdingTax,
  setIsWithholdingTax,
}: SellingSummaryProps) {
  const [isTaxModalOpen, setIsTaxModalOpen] = useState(false);

  const allDiscountsToDisplay = [...priceAdjustmentDiscounts, ...appliedDiscounts];

  // --- Calculation Helper (Main View) ---
  const calculateTax = (
    baseTotal: number,
    mode: VatCalculationMode,
    rate: number,
    isWht: boolean,
    whtPercent: number,
    whtMode: "pre-vat" | "post-vat",
  ) => {
    let subTotalBeforeVat = baseTotal;
    let vatAmount = 0;
    let grandTotal = baseTotal;

    const rateDecimal = rate / 100;

    switch (mode) {
      case "included":
        subTotalBeforeVat = baseTotal / (1 + rateDecimal);
        vatAmount = baseTotal - subTotalBeforeVat;
        grandTotal = baseTotal;
        break;
      case "excluded":
        vatAmount = baseTotal * rateDecimal;
        subTotalBeforeVat = baseTotal;
        grandTotal = baseTotal + vatAmount;
        break;
      case "off":
      default:
        subTotalBeforeVat = baseTotal;
        vatAmount = 0;
        grandTotal = baseTotal;
        break;
    }

    let withholdingTaxAmount = 0;
    if (isWht && whtPercent > 0) {
      withholdingTaxAmount = subTotalBeforeVat * (whtPercent / 100);
    }

    const finalPaymentAmount =
      whtMode === "pre-vat" ? grandTotal - withholdingTaxAmount : grandTotal + withholdingTaxAmount;

    return { subTotalBeforeVat, vatAmount, withholdingTaxAmount, finalPaymentAmount };
  };

  const mainCalc = useMemo(() => {
    return calculateTax(total, vatMode, vatRate, isWithholdingTax, withholdingTaxPercent, withholdingTaxVatMode);
  }, [total, vatMode, vatRate, isWithholdingTax, withholdingTaxPercent, withholdingTaxVatMode]);

  // --- Handlers ---
  const handleConfirmTaxSettings = (
    newVatMode: VatCalculationMode,
    newVatRate: number,
    newIsWht: boolean,
    newWhtPercent: number,
    newWhtVatMode: "pre-vat" | "post-vat",
  ) => {
    setVatMode(newVatMode);
    setVatRate(newVatRate);
    setIsWithholdingTax(newIsWht);
    setWithholdingTaxPercent(newWhtPercent);
    setWithholdingTaxVatMode(newWhtVatMode);
    setIsTaxInvoice(true); // Enable tax invoice when confirmed
  };

  // Logic การกด Toggle Checkbox
  const handleToggleTaxInvoice = () => {
    if (!isTaxInvoice) {
      // ถ้ายังไม่เปิด -> ให้เปิด Modal ตั้งค่า
      setIsTaxModalOpen(true);
    } else {
      // ถ้าเปิดอยู่ -> ให้ปิดทันที และปิด VAT Mode
      setIsTaxInvoice(false);
      setVatMode("off");
    }
  };

  const handleToggleWithholdingTax = () => {
    if (!isWithholdingTax) {
      setIsTaxModalOpen(true);
    } else {
      setIsWithholdingTax(false);
    }
  };

  return (
    <div className="mt-2 dark:border-gray-700">
      <div className="space-y-2 text-sm">
        {allDiscountsToDisplay.map((discount) => {
          const isAdjustment = discount.id.startsWith("adj-");
          
          // Calculate the actual discount amount in currency
          const discountAmount = discount.type === "percentage"
            ? (subtotal * discount.value) / 100
            : discount.value;

          return (
            <div key={discount.id} className="flex items-center justify-between text-red-600 dark:text-red-400">
              <span className="flex items-center gap-2">
                {discount.name}
                {!isAdjustment && (
                  <span className="font-mono text-xs">
                    ({discount.type === "percentage" ? `${discount.value}%` : `${discount.value}฿`})
                  </span>
                )}
              </span>
              <span className="flex items-center gap-2 font-medium">
                -{discountAmount.toFixed(2)} ฿
                {!isAdjustment && (
                  <button
                    onClick={() => !isLoading && onRemoveDiscount(discount.id)}
                    disabled={isLoading}
                    className="text-gray-400 transition-colors hover:text-red-500 disabled:opacity-50 dark:hover:text-red-300"
                  >
                    <FaTimes size={12} />
                  </button>
                )}
              </span>
            </div>
          );
        })}
      </div>

      {/* Tax Invoice Checkbox Row (Replaced with Lucide Icons) */}
      <div className="flex items-center justify-between py-2">
        <div onClick={handleToggleTaxInvoice} className="group flex cursor-pointer items-center gap-2 select-none">
          {isTaxInvoice ? (
            <CheckSquare className="text-blue-600 dark:text-blue-500" size={22} />
          ) : (
            <Square
              className="text-gray-400 transition-colors group-hover:text-gray-600 dark:text-gray-500 dark:group-hover:text-gray-400"
              size={22}
            />
          )}
          <span className="font-semibold text-gray-700 dark:text-gray-300">ออกใบกำกับภาษี</span>
        </div>

        {isTaxInvoice && (
          <button
            onClick={() => setIsTaxModalOpen(true)}
            className="flex items-center gap-1 text-sm text-blue-600 transition-colors hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300"
          >
            <FaCog /> ตั้งค่า
          </button>
        )}
      </div>

      {/* Withholding Tax Checkbox Row */}
      <div className="flex items-center justify-between py-2">
        <div onClick={handleToggleWithholdingTax} className="group flex cursor-pointer items-center gap-2 select-none">
          {isWithholdingTax ? (
            <CheckSquare className="text-blue-600 dark:text-blue-500" size={22} />
          ) : (
            <Square
              className="text-gray-400 transition-colors group-hover:text-gray-600 dark:text-gray-500 dark:group-hover:text-gray-400"
              size={22}
            />
          )}
          <span className="font-semibold text-gray-700 dark:text-gray-300">หัก ณ ที่จ่าย</span>
        </div>

        {isWithholdingTax && (
          <button
            onClick={() => setIsTaxModalOpen(true)}
            className="flex items-center gap-1 text-sm text-blue-600 transition-colors hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300"
          >
            <FaCog /> ตั้งค่า
          </button>
        )}
      </div>

      {/* Tax Breakdown Display (Only if Tax Invoice is active) */}
      <AnimatePresence>
        {isTaxInvoice && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="space-y-1 overflow-hidden border-t border-dashed border-gray-300 pt-2 text-sm text-gray-600 dark:border-gray-700 dark:text-gray-400"
          >
            <div className="flex justify-between">
              <span>มูลค่าก่อนภาษี</span>
              <span>{mainCalc.subTotalBeforeVat.toFixed(2)} ฿</span>
            </div>
            <div className="flex justify-between">
              <span>ภาษีมูลค่าเพิ่ม ({vatRate}%)</span>
              <span>{mainCalc.vatAmount.toFixed(2)} ฿</span>
            </div>
            {isWithholdingTax && withholdingTaxPercent > 0 && (
              <div className="flex justify-between text-red-500">
                <span>หัก ณ ที่จ่าย ({withholdingTaxPercent}%)</span>
                <span>-{mainCalc.withholdingTaxAmount.toFixed(2)} ฿</span>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      <div className="mt-2 flex items-center justify-between border-t-2 border-gray-300 pt-3 text-xl font-bold text-gray-900 dark:border-gray-600 dark:text-white">
        <span>ยอดสุทธิ</span>
        <span className="text-4xl text-emerald-600 dark:text-emerald-400">
          {isTaxInvoice ? mainCalc.finalPaymentAmount.toFixed(2) : total.toFixed(2)} ฿
        </span>
      </div>

      <Button
        variant="primary"
        className={`mt-4 w-full py-3 text-lg font-semibold shadow-lg transition-all ${
          isLoading
            ? "cursor-wait bg-gray-500 opacity-80"
            : "bg-gradient-to-r from-green-500 to-emerald-600 hover:from-green-600 hover:to-emerald-700"
        } disabled:cursor-not-allowed disabled:opacity-50`}
        onClick={onOpenPaymentModal}
        disabled={isActionDisabled || isLoading}
      >
        {isLoading ? (
          <div className="flex items-center justify-center gap-2">
            <FaSpinner className="animate-spin" />
            <span>กำลังประมวลผล...</span>
          </div>
        ) : hasActiveSession ? (
          "ดำเนินการชำระเงินต่อ"
        ) : (
          "ชำระเงิน"
        )}
      </Button>

      {/* Tax Configuration Modal Component */}
      <TaxConfigurationModal
        isOpen={isTaxModalOpen}
        onClose={() => setIsTaxModalOpen(false)}
        totalBaseAmount={total}
        initialVatMode={vatMode}
        initialVatRate={vatRate}
        initialIsWithholdingTax={isWithholdingTax}
        initialWhtPercent={withholdingTaxPercent}
        initialWhtVatMode={withholdingTaxVatMode}
        onConfirm={handleConfirmTaxSettings}
      />
    </div>
  );
}
