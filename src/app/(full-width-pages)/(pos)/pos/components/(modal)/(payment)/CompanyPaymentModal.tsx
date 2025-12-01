"use client";
import React, { useState, useMemo, useEffect, useRef } from "react";
import { Modal } from "@/components/ui/modal";
import Button from "@/components/ui/button/Button";
import { FaMoneyBillWave, FaQrcode, FaTruck, FaMix, FaUniversity } from "react-icons/fa";
import ConfirmationModal from "../ConfirmationModal";

import MixedPaymentComponent from "./(mix)/MixPaymentComponent";
import PromptPayPaymentComponent from "./PromptPayPaymentComponent";
import TransferPaymentComponent from "./(transfer)/TransferPaymentComponent";
import CashPaymentComponent, { CashPaymentHandle } from "./CashPaymentComponent";
import MixedPaymentExecution from "./(mix)/MixedPaymentExecution";
import SuccessScreen from "./SuccessScreen";
import { useConfirmation } from "../../../hooks/useConfirmation";
import { VatCalculationMode } from "../../../types/Receipt";
import { Payment, PaymentMethod, PAYMENT_METHOD_LABELS, PaymentSession } from "./types";

// Company Tabs (Restricted Options)
const companyTabs = [
  { id: "cash", label: "เงินสด", icon: FaMoneyBillWave },
  { id: "transfer", label: "ธนาคาร", icon: FaUniversity },
  { id: "promptpay", label: "พร้อมเพย์", icon: FaQrcode },
  { id: "mixed", label: "ผสม", icon: FaMix },
  { id: "app", label: "แอป", icon: FaTruck },
];

// Helper Component (Reused)
const NoteInputSection: React.FC<{ value: string; onChange: (e: React.ChangeEvent<HTMLTextAreaElement>) => void }> = ({
  value,
  onChange,
}) => (
  <div className="mb-3 md:mb-5">
    <label
      htmlFor="payment-note"
      className="mb-2 flex items-center gap-2 text-base font-semibold text-gray-700 dark:text-gray-300"
    >
      หมายเหตุ
    </label>
    <textarea
      id="payment-note"
      value={value}
      onChange={onChange}
      rows={2}
      placeholder="ระบุรายละเอียดเพิ่มเติม"
      className="w-full rounded-lg border-gray-300 bg-white p-3 text-base shadow-sm focus:border-blue-500 focus:ring-1 focus:ring-blue-500 dark:border-gray-600 dark:bg-gray-800 dark:text-white"
    />
  </div>
);

const VAT_RATE = 0.07;

interface CompanyPaymentModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCancelTransaction: () => Promise<void>;
  onSavePaymentMethods: (payments: Payment[]) => Promise<unknown>;
  onConfirmPayment: (payment: Payment, amount: number, tendered?: number) => Promise<unknown>;
  isSaving?: boolean;
  totalToPay: number;
  paymentSession?: PaymentSession | null;
  onPaymentSuccess: (payments: Payment[], change: number) => void;
  onFinishTransaction: () => void;
  onPrintShortReceipt: () => void;
  onPrintFullReceipt: () => void;
  onSendEReceipt: () => void;
  vatMode: VatCalculationMode;
  setVatMode: (mode: VatCalculationMode) => void;
  withholdingTaxPercent: number;
  setWithholdingTaxPercent: (percent: number) => void;
  withholdingTaxVatMode: "pre-vat" | "post-vat";
  setWithholdingTaxVatMode: (mode: "pre-vat" | "post-vat") => void;
  paymentMethod: PaymentMethod;
  setPaymentMethod: (method: PaymentMethod) => void;
  initialPayments?: Payment[];
  isProcessingPayment?: boolean;
}

export default function CompanyPaymentModal({
  isOpen,
  onClose,
  onCancelTransaction,
  onSavePaymentMethods,
  onConfirmPayment,
  isSaving = false,
  totalToPay,
  paymentSession,
  onPaymentSuccess,
  onFinishTransaction,
  onPrintShortReceipt,
  onPrintFullReceipt,
  onSendEReceipt,
  vatMode,
  setVatMode,
  withholdingTaxPercent,
  setWithholdingTaxPercent,
  withholdingTaxVatMode,
  setWithholdingTaxVatMode,
  paymentMethod,
  setPaymentMethod,
  initialPayments = [],
  isProcessingPayment = false,
}: CompanyPaymentModalProps) {
  const [paymentStep, setPaymentStep] = useState<"selecting" | "awaiting" | "success">("selecting");
  const [note, setNote] = useState("");
  const [isCanceling, setIsCanceling] = useState(false);
  const cashPaymentRef = useRef<CashPaymentHandle>(null);
  const [mixedPayments, setMixedPayments] = useState<Payment[]>([]);
  const [selectedPaymentMethods, setSelectedPaymentMethods] = useState<Payment[]>([]);
  const confirmation = useConfirmation();

  // Sync Tax Settings
  useEffect(() => {
    if (isOpen && paymentSession?.taxSettings) {
      const { vatMode, withholdingTaxPercent, withholdingTaxVatMode } = paymentSession.taxSettings;
      setVatMode(vatMode);
      setWithholdingTaxPercent(withholdingTaxPercent);
      setWithholdingTaxVatMode(withholdingTaxVatMode as "pre-vat" | "post-vat");
    }
  }, [isOpen, paymentSession, setVatMode, setWithholdingTaxPercent, setWithholdingTaxVatMode]);

  // Calculations
  const { subTotalBeforeVat, vatAmount, withholdingTaxAmount, finalPaymentAmount } = useMemo(() => {
    if (paymentSession?.summary) {
      const s = paymentSession.summary;
      return {
        subTotalBeforeVat: s.priceBeforeVat,
        vatAmount: s.vatAmount,
        withholdingTaxAmount: s.whtAmount,
        finalPaymentAmount: s.remaining,
      };
    }
    // Fallback
    let fallbackSubTotal = totalToPay;
    let fallbackVat = 0;
    let fallbackGrandTotal = totalToPay;

    if (vatMode === "included") {
      fallbackSubTotal = totalToPay / (1 + VAT_RATE);
      fallbackVat = totalToPay - fallbackSubTotal;
    } else if (vatMode === "excluded") {
      fallbackVat = totalToPay * VAT_RATE;
      fallbackGrandTotal = totalToPay + fallbackVat;
      fallbackSubTotal = totalToPay;
    }

    let fallbackWht = 0;
    if (withholdingTaxPercent > 0) {
      fallbackWht = fallbackSubTotal * (withholdingTaxPercent / 100);
    }

    const fallbackFinal =
      withholdingTaxVatMode === "pre-vat" ? fallbackGrandTotal - fallbackWht : fallbackGrandTotal + fallbackWht;

    return {
      subTotalBeforeVat: fallbackSubTotal,
      vatAmount: fallbackVat,
      withholdingTaxAmount: fallbackWht,
      finalPaymentAmount: fallbackFinal,
    };
  }, [paymentSession, totalToPay, vatMode, withholdingTaxPercent, withholdingTaxVatMode]);

  const totalPaidInMix = useMemo(() => mixedPayments.reduce((sum, p) => sum + p.amount, 0), [mixedPayments]);
  const remainingInMix = Math.max(0, finalPaymentAmount - totalPaidInMix);
  const isMixComplete = remainingInMix < 0.01;

  // Initialization
  useEffect(() => {
    if (isOpen) {
      setPaymentStep("selecting");
      setNote("");
      setSelectedPaymentMethods([]);
      cashPaymentRef.current?.reset();

      if (initialPayments.length > 0) {
        setPaymentMethod("mixed");
        setMixedPayments(initialPayments);
      } else {
        setPaymentMethod(companyTabs[0].id as PaymentMethod);
        setMixedPayments([]);
      }
    }
  }, [isOpen, initialPayments, setPaymentMethod]);

  useEffect(() => {
    if (isOpen && initialPayments.length > 0) {
      setMixedPayments(initialPayments);
      if (paymentMethod === "mixed" || paymentStep === "awaiting") {
        setSelectedPaymentMethods(initialPayments);
        if (paymentStep === "selecting") setPaymentStep("awaiting");
      }
    }
  }, [isOpen, initialPayments, paymentMethod, paymentStep]);

  const handleCancelClick = () => {
    confirmation.showConfirmation({
      title: "ยกเลิกรายการ?",
      message: "การกระทำนี้จะลบรายการชำระเงินที่บันทึกไว้ในระบบทั้งหมด คุณแน่ใจหรือไม่?",
      type: "warning",
      confirmText: "ใช่, ยกเลิกรายการ",
      cancelText: "ปิดหน้าต่าง",
      showCancel: true,
      onConfirm: async () => {
        try {
          setIsCanceling(true);
          await onCancelTransaction();
          setPaymentStep("selecting");
          setMixedPayments([]);
          setSelectedPaymentMethods([]);
          setNote("");
          cashPaymentRef.current?.reset();
          onClose();
        } catch (error) {
          console.error("Cancel failed", error);
        } finally {
          setIsCanceling(false);
        }
      },
    });
  };

  const handleSaveAndContinue = () => {
    let finalPayments: Payment[] = [];
    const amountToPay = finalPaymentAmount;

    const createPaymentObject = (method: string, amount: number): Payment => {
      const payment: Payment = { method, amount };
      if (note.trim() !== "") payment.note = note.trim();
      return payment;
    };

    switch (paymentMethod) {
      case "cash":
        const cashReceived = cashPaymentRef.current?.getCashReceived() ?? 0;
        if (cashReceived < amountToPay) {
          confirmation.showConfirmation({
            title: "จำนวนเงินไม่พอ",
            message: "กรุณาใส่จำนวนเงินให้ครบตามยอดที่ต้องชำระ",
            type: "warning",
            confirmText: "ตกลง",
            showCancel: false,
          });
          return;
        }
        finalPayments.push(createPaymentObject(PAYMENT_METHOD_LABELS.cash, amountToPay));
        break;
      case "mixed":
        if (!isMixComplete) {
          confirmation.showConfirmation({
            title: "ยอดชำระไม่ครบ",
            message: `ขาดอีก ${remainingInMix.toFixed(2)} บาท กรุณาเพิ่มวิธีการชำระเงิน`,
            type: "warning",
            confirmText: "ตกลง",
            showCancel: false,
          });
          return;
        }
        finalPayments = mixedPayments.map((p) => ({
          ...p,
          ...(note.trim() !== "" && { note: note.trim() }),
        }));
        break;
      default:
        finalPayments.push(createPaymentObject(PAYMENT_METHOD_LABELS[paymentMethod], amountToPay));
    }

    const paymentSummary = finalPayments.map((p) => `• ${p.method}: ฿${p.amount.toFixed(2)}`).join("\n");
    const summaryMessage = `ยอดชำระสุทธิ: ฿${finalPaymentAmount.toFixed(2)}\n\nวิธีการชำระเงิน:\n${paymentSummary}\n\nต้องการบันทึกการชำระเงินหรือไม่?`;

    confirmation.showConfirmation({
      title: "บันทึกรายการชำระเงิน",
      message: summaryMessage,
      type: "info",
      confirmText: "บันทึก",
      cancelText: "กลับ",
      showCancel: true,
      onConfirm: async () => {
        setSelectedPaymentMethods(finalPayments);
        try {
          await onSavePaymentMethods(finalPayments);
          setPaymentStep("awaiting");
        } catch {}
      },
    });
  };

  const isButtonDisabled = useMemo(() => {
    if (paymentMethod === "mixed") return !isMixComplete;
    return false;
  }, [paymentMethod, isMixComplete]);

  return (
    <>
      <Modal
        isOpen={isOpen}
        onClose={onClose}
        showCloseButton={false}
        className="no-scrollbar w-full rounded-none shadow-2xl md:h-full md:max-h-[820px] md:max-w-7xl 2xl:rounded-2xl"
      >
        {paymentStep === "success" ? (
          <SuccessScreen
            changeAmount={paymentMethod === "cash" ? (cashPaymentRef.current?.getChange() ?? 0) : 0}
            onFinishTransaction={onFinishTransaction}
            onPrintShortReceipt={onPrintShortReceipt}
            onPrintFullReceipt={onPrintFullReceipt}
            onSendEReceipt={onSendEReceipt}
          />
        ) : paymentStep === "awaiting" ? (
          <MixedPaymentExecution
            payments={selectedPaymentMethods}
            totalAmount={finalPaymentAmount}
            onCancelTransaction={async () => {
              try {
                setIsCanceling(true);
                await onCancelTransaction();
                setPaymentStep("selecting");
                setMixedPayments([]);
                setSelectedPaymentMethods([]);
                setNote("");
                cashPaymentRef.current?.reset();
                onClose();
              } catch (error) {
                console.error("Cancel failed", error);
              } finally {
                setIsCanceling(false);
              }
            }}
            onConfirmPayment={async (index, amount, tendered) => {
              const payment = selectedPaymentMethods[index];
              if (!payment) return;
              try {
                await onConfirmPayment(payment, amount, tendered);
                const updated = [...selectedPaymentMethods];
                updated[index] = {
                  ...updated[index],
                  amount: amount,
                  details: { ...updated[index].details, status: "SUCCESS" },
                };
                setSelectedPaymentMethods(updated);
                const allComplete = updated.every((p) => (p.details as { status?: string })?.status === "SUCCESS");
                if (allComplete) {
                  setTimeout(() => {
                    onPaymentSuccess(updated, 0);
                    onClose();
                  }, 500);
                }
              } catch (error) {
                console.error("Failed to confirm payment", error);
              }
            }}
            onUpdatePayment={(index, newAmount) => {
              const updated = [...selectedPaymentMethods];
              updated[index] = { ...updated[index], amount: newAmount };
              setSelectedPaymentMethods(updated);
            }}
            onRemovePayment={(index) => {
              const updated = selectedPaymentMethods.filter((_, i) => i !== index);
              setSelectedPaymentMethods(updated);
              if (updated.length === 0) setPaymentStep("selecting");
            }}
          />
        ) : (
          <div className="flex h-screen flex-col md:h-[820px] 2xl:rounded-2xl dark:bg-gray-900">
            <div className="flex flex-1 flex-col overflow-hidden md:flex-row">
              <div className="flex w-full flex-col border-b border-gray-200 md:w-3/5 md:border-r md:border-b-0 dark:border-gray-700/50">
                <div className="border-b border-gray-200 p-3 md:p-5 dark:border-gray-700/50">
                  <h2 className="mb-2 text-lg font-bold text-gray-800 md:mb-3 md:text-xl dark:text-white">
                    เลือกวิธีการชำระเงิน (Company)
                  </h2>
                  <div className="no-scrollbar grid auto-cols-max grid-flow-col gap-2 overflow-x-auto p-1 md:grid-cols-7">
                    {companyTabs.map((tab) => (
                      <button
                        key={tab.id}
                        onClick={() => setPaymentMethod(tab.id as PaymentMethod)}
                        className={`flex w-20 flex-col items-center justify-center gap-1.5 rounded-xl p-2.5 font-semibold transition-all duration-200 md:w-auto ${
                          paymentMethod === tab.id
                            ? "scale-105 bg-blue-500 text-white"
                            : "bg-gray-200/50 text-gray-700 hover:bg-gray-200 dark:bg-gray-800/60 dark:text-gray-300 dark:hover:bg-gray-700"
                        }`}
                      >
                        <tab.icon size={18} className="md:h-[22px] md:w-[22px]" />
                        <span className="text-xs leading-tight">{tab.label}</span>
                      </button>
                    ))}
                  </div>
                </div>
                <div className="flex-1 overflow-y-auto bg-gray-100/30 dark:bg-black/20">
                  {paymentMethod === "mixed" ? (
                    <MixedPaymentComponent
                      totalToPay={finalPaymentAmount}
                      payments={mixedPayments}
                      onPaymentsChange={setMixedPayments}
                    />
                  ) : paymentMethod === "cash" ? (
                    <CashPaymentComponent ref={cashPaymentRef} totalToPay={finalPaymentAmount} />
                  ) : paymentMethod === "transfer" ? (
                    <TransferPaymentComponent totalToPay={finalPaymentAmount} />
                  ) : paymentMethod === "promptpay" ? (
                    <PromptPayPaymentComponent totalToPay={finalPaymentAmount} />
                  ) : (
                    <div className="flex h-full flex-col items-center justify-center gap-4 p-4 text-center">
                      <h3 className="text-xl font-bold text-gray-700 md:text-2xl dark:text-gray-300">
                        {PAYMENT_METHOD_LABELS[paymentMethod]}
                      </h3>
                    </div>
                  )}
                </div>
              </div>

              <div className="flex w-full flex-col md:w-2/5 dark:bg-gray-800/50">
                <div className="no-scrollbar flex-1 overflow-y-auto p-3 md:p-6">
                  <h3 className="mb-3 text-lg font-bold text-gray-800 md:mb-5 md:text-xl dark:text-white">
                    หมายเหตุเพิ่มเติม
                  </h3>
                  <NoteInputSection value={note} onChange={(e) => setNote(e.target.value)} />
                  <h3 className="mb-3 text-lg font-bold text-gray-800 md:mb-5 md:text-xl dark:text-white">
                    สรุปยอดชำระ
                  </h3>
                  <div className="space-y-2 rounded-xl border border-gray-200 bg-gradient-to-br from-white/80 to-gray-50/50 p-3 shadow-sm backdrop-blur-sm md:space-y-3 md:p-3 dark:border-gray-700/50 dark:from-gray-700/30 dark:to-gray-800/30">
                    <div className="flex justify-between text-xs text-gray-600 md:text-sm dark:text-gray-400">
                      <span>มูลค่าก่อนภาษี</span>
                      <span>฿{subTotalBeforeVat.toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between text-xs text-gray-600 md:text-sm dark:text-gray-400">
                      <span>ภาษี ({paymentSession?.taxSettings?.vatPercent ?? 7}%)</span>
                      <span>฿{vatAmount.toFixed(2)}</span>
                    </div>
                    {withholdingTaxAmount > 0 && (
                      <div className="flex justify-between text-xs text-red-600 md:text-sm dark:text-red-400">
                        <span>
                          WHT ({paymentSession?.taxSettings?.withholdingTaxPercent ?? withholdingTaxPercent}%)
                        </span>
                        <span>(-{withholdingTaxAmount.toFixed(2)})</span>
                      </div>
                    )}
                    <div className="flex items-center justify-between border-t border-gray-300 pt-2 dark:border-gray-600">
                      <span className="text-sm font-bold text-gray-800 md:text-base dark:text-white">ยอดชำระสุทธิ</span>
                      <span className="text-2xl font-bold text-blue-600 md:text-3xl dark:text-blue-400">
                        ฿{finalPaymentAmount.toFixed(2)}
                      </span>
                    </div>
                    {paymentMethod === "mixed" && (
                      <div className="border-t border-gray-200 pt-2 md:pt-3 dark:border-gray-600">
                        <div className="flex justify-between py-1 text-xs md:text-sm">
                          <span className="text-gray-600 dark:text-gray-400">ชำระแล้ว</span>
                          <span className="font-semibold text-green-600 dark:text-green-400">
                            ฿{totalPaidInMix.toFixed(2)}
                          </span>
                        </div>
                        <div className="flex justify-between py-1">
                          <span className="text-sm font-bold text-gray-700 md:text-base dark:text-gray-300">
                            คงเหลือ
                          </span>
                          <span
                            className={`text-base font-bold md:text-lg ${remainingInMix > 0.001 ? "text-red-500" : "text-green-600 dark:text-green-400"}`}
                          >
                            ฿{remainingInMix.toFixed(2)}
                          </span>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between border-t border-gray-200 p-2 dark:border-gray-700/50 dark:bg-gray-800/50">
              <Button
                onClick={handleCancelClick}
                variant="outline"
                disabled={isCanceling || isSaving}
                className={`w-auto px-6 py-2 text-sm font-semibold text-gray-600 hover:bg-gray-200/50 md:py-2.5 md:text-base dark:text-gray-400 dark:hover:bg-gray-700/50 ${isCanceling ? "opacity-50" : ""}`}
              >
                {isCanceling ? "กำลังยกเลิก..." : "ยกเลิก"}
              </Button>
              <Button
                onClick={handleSaveAndContinue}
                disabled={isButtonDisabled || isSaving || isCanceling || isProcessingPayment}
                className={`w-auto px-8 py-3 text-sm font-bold transition-all duration-300 md:py-3.5 md:text-base ${isButtonDisabled || isSaving || isCanceling || isProcessingPayment ? "cursor-not-allowed bg-gray-400 opacity-50 dark:bg-gray-600" : paymentMethod === "mixed" ? "bg-blue-500 text-white shadow-lg hover:bg-blue-600 hover:shadow-xl" : "bg-green-500 text-white shadow-lg hover:bg-green-600 hover:shadow-xl"}`}
              >
                {isProcessingPayment
                  ? "กำลังประมวลผล..."
                  : isSaving
                    ? "กำลังบันทึกข้อมูล..."
                    : paymentMethod === "mixed"
                      ? "บันทึกและยืนยันการชำระเงิน"
                      : "ยืนยันการชำระเงิน"}
              </Button>
            </div>
          </div>
        )}
      </Modal>
      <ConfirmationModal
        isOpen={confirmation.isOpen}
        onClose={confirmation.hideConfirmation}
        onConfirm={confirmation.config.onConfirm}
        title={confirmation.config.title}
        message={confirmation.config.message}
        type={confirmation.config.type}
        confirmText={confirmation.config.confirmText}
        cancelText={confirmation.config.cancelText}
        showCancel={confirmation.config.showCancel}
      />
    </>
  );
}
