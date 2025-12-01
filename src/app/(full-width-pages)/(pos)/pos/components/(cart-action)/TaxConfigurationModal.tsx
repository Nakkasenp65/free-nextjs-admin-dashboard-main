"use client";
import React, { useState, useEffect, useMemo } from "react";
import { Modal } from "@/components/ui/modal";
import { FaTimes, FaCheckCircle, FaCalculator, FaPercentage } from "react-icons/fa";
import { motion } from "framer-motion";
import Button from "@/components/ui/button/Button";
import { VatCalculationMode } from "../../types/Receipt";

// --- Interfaces ---
interface TaxConfigurationModalProps {
  isOpen: boolean;
  onClose: () => void;
  totalBaseAmount: number; // The base total amount to calculate preview
  initialVatMode: VatCalculationMode;
  initialVatRate: number; // ADD: รับค่าเริ่มต้น VAT Rate
  initialIsWithholdingTax: boolean; // ADD: Explicit WHT state
  initialWhtPercent: number;
  initialWhtVatMode: "pre-vat" | "post-vat";
  onConfirm: (
    vatMode: VatCalculationMode,
    vatRate: number, // ADD: ส่งค่า VAT Rate กลับ
    isWht: boolean, // ADD: ส่งค่า WHT state กลับ
    whtPercent: number,
    whtVatMode: "pre-vat" | "post-vat",
  ) => void;
}

export default function TaxConfigurationModal({
  isOpen,
  onClose,
  totalBaseAmount,
  initialVatMode,
  initialVatRate, // ADD
  initialIsWithholdingTax,
  initialWhtPercent,
  initialWhtVatMode,
  onConfirm,
}: TaxConfigurationModalProps) {
  // --- Local State for Modal Interaction ---
  const [localVatMode, setLocalVatMode] = useState<VatCalculationMode>(initialVatMode);
  const [localVatRate, setLocalVatRate] = useState<number>(initialVatRate); // ADD: State สำหรับ VAT Rate
  const [localIsWithholdingTax, setLocalIsWithholdingTax] = useState<boolean>(initialIsWithholdingTax);
  const [localWhtPercent, setLocalWhtPercent] = useState<number>(initialWhtPercent);
  const [localWhtVatMode, setLocalWhtVatMode] = useState<"pre-vat" | "post-vat">(initialWhtVatMode);

  // --- Sync State when Modal Opens ---
  useEffect(() => {
    if (isOpen) {
      setLocalVatMode(initialVatMode);
      setLocalVatRate(initialVatRate); // Sync VAT Rate
      setLocalIsWithholdingTax(initialIsWithholdingTax);
      setLocalWhtPercent(initialWhtPercent);
      setLocalWhtVatMode(initialWhtVatMode);
    }
  }, [isOpen, initialVatMode, initialVatRate, initialIsWithholdingTax, initialWhtPercent, initialWhtVatMode]);

  // --- Calculation Helper (Internal for Preview) ---
  const calculatePreview = (
    baseTotal: number,
    mode: VatCalculationMode,
    vatRate: number, // ADD: รับ parameter rate
    isWht: boolean,
    whtPercent: number,
    whtMode: "pre-vat" | "post-vat",
  ) => {
    let subTotalBeforeVat = baseTotal;
    let vatAmount = 0;
    let grandTotal = baseTotal;

    // Convert percentage to decimal (e.g., 7 -> 0.07)
    const rateDecimal = vatRate / 100;

    switch (mode) {
      case "included":
        // Formula: Price / (1 + rate)
        subTotalBeforeVat = baseTotal / (1 + rateDecimal);
        vatAmount = baseTotal - subTotalBeforeVat;
        grandTotal = baseTotal;
        break;
      case "excluded":
        // Formula: Price * rate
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

  // --- Memoized Calculation ---
  const modalCalc = useMemo(() => {
    return calculatePreview(
      totalBaseAmount,
      localVatMode,
      localVatRate,
      localIsWithholdingTax,
      localWhtPercent,
      localWhtVatMode,
    );
  }, [totalBaseAmount, localVatMode, localVatRate, localIsWithholdingTax, localWhtPercent, localWhtVatMode]);

  // --- Handlers ---
  const handleConfirm = () => {
    onConfirm(localVatMode, localVatRate, localIsWithholdingTax, localWhtPercent, localWhtVatMode);
    onClose();
  };

  const vatModesList: { mode: VatCalculationMode; label: string; desc: string }[] = [
    { mode: "included", label: "รวมในยอด", desc: "Included" },
    { mode: "excluded", label: "แยกนอก", desc: "Excluded" },
    { mode: "off", label: "ไม่คิดภาษี", desc: "No VAT" },
  ];

  return (
    <Modal isOpen={isOpen} onClose={onClose} className="w-full max-w-md" showCloseButton={false}>
      {/* Modal Header */}
      <div className="flex items-center justify-between border-b border-gray-100 px-5 py-4 dark:border-gray-700 dark:bg-gray-900">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-blue-100 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400">
            <FaCalculator size={14} />
          </div>
          <h3 className="text-lg font-bold text-gray-800 dark:text-white">ตั้งค่าภาษี (Tax Config)</h3>
        </div>
        <button
          onClick={onClose}
          className="rounded-full p-2 text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-600 dark:hover:bg-gray-800 dark:hover:text-gray-200"
        >
          <FaTimes />
        </button>
      </div>

      <div className="flex flex-col gap-6 p-5">
        {/* Section 1: VAT Mode Selection & Rate Input */}
        <div>
          <div className="mb-3 flex items-center justify-between">
            <label className="text-sm font-semibold text-gray-700 dark:text-gray-300">
              รูปแบบภาษีมูลค่าเพิ่ม (VAT)
            </label>
            {/* ADD: Input for VAT Rate */}
            <div className="flex items-center gap-2">
              <span className="text-xs text-gray-500">อัตรา (%)</span>
              <input
                type="number"
                inputMode="decimal"
                min="0"
                value={localVatRate}
                onChange={(e) => setLocalVatRate(Number(e.target.value))}
                className="w-16 rounded-md border border-gray-300 px-2 py-1 text-right text-sm font-semibold focus:border-blue-500 focus:outline-none dark:border-gray-600 dark:bg-gray-800 dark:text-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            {vatModesList.map(({ mode, label, desc }) => {
              const isActive = localVatMode === mode;
              return (
                <button
                  key={mode}
                  onClick={() => setLocalVatMode(mode)}
                  className={`group relative flex flex-col items-center justify-center rounded-xl border p-3 transition-all duration-200 ${
                    isActive
                      ? "border-blue-500 bg-blue-50 text-blue-700 shadow-sm dark:border-blue-500 dark:bg-blue-900/20 dark:text-blue-300"
                      : "border-gray-200 bg-white text-gray-600 hover:border-blue-300 hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-400 dark:hover:border-gray-600"
                  }`}
                >
                  {isActive && (
                    <div className="absolute top-2 right-2 text-blue-600 dark:text-blue-400">
                      <FaCheckCircle size={14} />
                    </div>
                  )}
                  <span className="text-sm font-bold">{label}</span>
                  <span className="text-[10px] opacity-80">{desc}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Section 2: Withholding Tax (WHT) */}
          <div
            className={`rounded-xl border transition-all duration-300 ${
              localIsWithholdingTax
                ? "border-blue-200 bg-blue-50/30 dark:border-blue-800 dark:bg-blue-900/10"
                : "border-gray-200 bg-white dark:border-gray-700 dark:bg-gray-800"
            }`}
          >
            {/* Header Toggle */}
            <div
              className="flex cursor-pointer items-center justify-between p-4"
              onClick={() => setLocalIsWithholdingTax(!localIsWithholdingTax)}
            >
              <div className="flex items-center gap-3">
                <div
                  className={`flex h-8 w-8 items-center justify-center rounded-full transition-colors ${
                    localIsWithholdingTax
                      ? "bg-blue-100 text-blue-600"
                      : "bg-gray-100 text-gray-400 dark:bg-gray-700"
                  }`}
                >
                <FaPercentage size={12} />
              </div>
              <div>
                <span className="block text-sm font-semibold text-gray-800 dark:text-gray-200">หัก ณ ที่จ่าย</span>
                <span className="text-xs text-gray-500 dark:text-gray-400">สำหรับนิติบุคคล</span>
              </div>
            </div>

            <div
              className={`relative h-6 w-11 rounded-full transition-colors duration-200 ${
                localIsWithholdingTax ? "bg-blue-600" : "bg-gray-300 dark:bg-gray-600"
              }`}
            >
              <div
                className={`absolute top-1 left-1 h-4 w-4 rounded-full bg-white shadow transition-transform duration-200 ${
                  localIsWithholdingTax ? "translate-x-5" : "translate-x-0"
                }`}
              />
            </div>
          </div>

          {/* Expandable Content */}
          <motion.div
            initial={false}
            animate={{ height: localIsWithholdingTax ? "auto" : 0, opacity: localIsWithholdingTax ? 1 : 0 }}
            className="overflow-hidden"
          >
            <div className="border-t border-dashed border-gray-200 p-4 pt-3 dark:border-gray-700">
              <div className="flex flex-col gap-4 sm:flex-row">
                {/* Rate Input */}
                <div className="flex-1">
                  <label className="mb-1.5 block text-xs font-medium text-gray-500 dark:text-gray-400">
                    อัตราภาษี (%)
                  </label>
                  <div className="relative">
                    <input
                      type="number"
                      inputMode="decimal"
                      min="0"
                      value={localWhtPercent}
                      onChange={(e) => setLocalWhtPercent(Number(e.target.value))}
                      className="w-full rounded-lg border border-gray-300 bg-white py-2 pr-8 pl-3 text-sm font-semibold text-gray-800 focus:border-blue-500 focus:ring-1 focus:ring-blue-500 focus:outline-none dark:border-gray-600 dark:bg-gray-700 dark:text-white"
                    />
                    <span className="absolute top-1/2 right-3 -translate-y-1/2 text-xs text-gray-400">%</span>
                  </div>
                </div>

                {/* Calculation Mode Toggle */}
                <div className="flex-[2]">
                  <label className="mb-1.5 block text-xs font-medium text-gray-500 dark:text-gray-400">
                    วิธีการคำนวณ
                  </label>
                  <div className="flex rounded-lg bg-gray-100 p-1 dark:bg-gray-700">
                    <button
                      onClick={() => setLocalWhtVatMode("pre-vat")}
                      className={`flex-1 rounded-md py-1.5 text-xs font-medium transition-all ${
                        localWhtVatMode === "pre-vat"
                          ? "bg-white text-blue-700 shadow-sm dark:bg-gray-600 dark:text-blue-300"
                          : "text-gray-500 hover:text-gray-700 dark:text-gray-400"
                      }`}
                    >
                      หักก่อน VAT
                    </button>
                    <button
                      onClick={() => setLocalWhtVatMode("post-vat")}
                      className={`flex-1 rounded-md py-1.5 text-xs font-medium transition-all ${
                        localWhtVatMode === "post-vat"
                          ? "bg-white text-blue-700 shadow-sm dark:bg-gray-600 dark:text-blue-300"
                          : "text-gray-500 hover:text-gray-700 dark:text-gray-400"
                      }`}
                    >
                      หักหลัง VAT
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        </div>

        {/* Section 3: Live Preview */}
        <div className="rounded-xl bg-gray-50 p-4 ring-1 ring-gray-200 dark:bg-gray-800/50 dark:ring-gray-700">
          <h4 className="mb-3 flex items-center gap-2 text-sm font-bold text-gray-700 dark:text-gray-300">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500"></span>
            สรุปยอด (Preview)
          </h4>
          <div className="space-y-2 text-sm">
            <div className="flex justify-between text-gray-600 dark:text-gray-400">
              <span>มูลค่าก่อนภาษี</span>
              <span className="font-mono">{modalCalc.subTotalBeforeVat.toFixed(2)}</span>
            </div>
            <div className="flex justify-between text-gray-600 dark:text-gray-400">
              <span>ภาษีมูลค่าเพิ่ม ({localVatRate}%)</span>
              <span className="font-mono">{modalCalc.vatAmount.toFixed(2)}</span>
            </div>

            {localIsWithholdingTax && localWhtPercent > 0 && (
              <div className="flex justify-between text-red-500 dark:text-red-400">
                <span className="flex items-center gap-1">
                  หัก ณ ที่จ่าย ({localWhtPercent}%)
                  <span className="rounded bg-red-100 px-1 py-0.5 text-[10px] dark:bg-red-900/30">
                    {localWhtVatMode === "pre-vat" ? "Pre" : "Post"}
                  </span>
                </span>
                <span className="font-mono">-{modalCalc.withholdingTaxAmount.toFixed(2)}</span>
              </div>
            )}

            <div className="mt-3 flex justify-between border-t border-gray-200 pt-3 text-base font-bold text-gray-900 dark:border-gray-700 dark:text-white">
              <span>ยอดสุทธิที่ต้องชำระ</span>
              <span className="text-emerald-600 dark:text-emerald-400">
                {modalCalc.finalPaymentAmount.toFixed(2)} ฿
              </span>
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex gap-3 pt-2">
          <Button
            variant="outline"
            onClick={onClose}
            className="flex-1 py-2.5 text-gray-600 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-800"
          >
            ยกเลิก
          </Button>
          <Button variant="primary" onClick={handleConfirm} className="flex-[2] bg-blue-600 py-2.5 hover:bg-blue-700">
            ยืนยันการตั้งค่า
          </Button>
        </div>
      </div>
    </Modal>
  );
}
