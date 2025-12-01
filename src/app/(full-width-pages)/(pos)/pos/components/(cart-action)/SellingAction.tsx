"use client";
import React, { useMemo } from "react";
import { Customer, Product, Discount } from "../../types/Pos";
import { VatCalculationMode } from "../../types/Receipt";

import SellingList from "./SellingList";
import SellingSummary from "./SellingSummary";
import BarcodeInput from "./BarcodeInput";
import { GroupedProduct, SubItem } from "../../page";
import { useConfirmation } from "../../hooks/useConfirmation";
import ConfirmationModal from "../(modal)/ConfirmationModal";
import CustomerAvatar from "../CustomerAvatar";
import { levelDetails } from "../../utils/customerUtils";
import { FaUser } from "react-icons/fa";

interface SellingActionProps {
  selectedProductsMap: Map<number, GroupedProduct>;
  updateCart: (productId: number, updatedItems: SubItem[]) => void;
  currentCustomer: Customer | null;
  appliedDiscounts: Discount[];
  priceAdjustmentDiscounts: Discount[];
  onDiscountsChange: (discounts: Discount[]) => void;
  onOpenRetailPayment: () => void;
  productsMap: Map<number, Product>;
  hasActiveSession?: boolean;
  onRemoveItem?: (uniqueId: string, name: string) => void;
  onRenewItem?: (uniqueId: string, productId: string) => void;
  onUpdateItem?: (uniqueId: string, price: number) => void;
  onAddByBarcode?: (barcode: string) => void;
  isLoading?: boolean;

  // Tax Props
  vatMode: VatCalculationMode;
  setVatMode: (mode: VatCalculationMode) => void;
  vatRate: number; // ADD: รับค่า VAT Rate
  setVatRate: (rate: number) => void; // ADD: รับฟังก์ชันแก้ไข VAT Rate
  withholdingTaxPercent: number;
  setWithholdingTaxPercent: (percent: number) => void;
  withholdingTaxVatMode: "pre-vat" | "post-vat";
  setWithholdingTaxVatMode: (mode: "pre-vat" | "post-vat") => void;
  isTaxInvoice: boolean;
  setIsTaxInvoice: (value: boolean) => void;
  isWithholdingTax: boolean;
  setIsWithholdingTax: (value: boolean) => void;
}

export default function SellingAction({
  selectedProductsMap,
  updateCart,
  currentCustomer,
  appliedDiscounts,
  priceAdjustmentDiscounts,
  onDiscountsChange,
  onOpenRetailPayment,
  productsMap,
  hasActiveSession = false,
  onRemoveItem,
  onRenewItem,
  onUpdateItem,
  onAddByBarcode,
  isLoading = false,

  vatMode,
  setVatMode,
  vatRate, // ADD
  setVatRate, // ADD
  withholdingTaxPercent,
  setWithholdingTaxPercent,
  withholdingTaxVatMode,
  setWithholdingTaxVatMode,
  isTaxInvoice,
  setIsTaxInvoice,
  isWithholdingTax,
  setIsWithholdingTax,
}: SellingActionProps) {
  const allDiscounts = useMemo(() => {
    return [...appliedDiscounts, ...priceAdjustmentDiscounts];
  }, [appliedDiscounts, priceAdjustmentDiscounts]);

  const { subtotal, total } = useMemo(() => {
    const allItems: SubItem[] = Array.from(selectedProductsMap.values()).flatMap((group) => group.items);

    const sub = allItems.reduce((sum, item) => {
      const product = productsMap.get(item.productId);
      let originalPrice = item.unitPrice;

      if (product?.prices) {
        originalPrice = Number(product.prices.level_1) || 0;
      } else if (product?.price) {
        if (typeof product.price === "object") {
          originalPrice = Number((product.price as { level_1?: string | number }).level_1) || 0;
        } else {
          originalPrice = Number(product.price) || 0;
        }
      }

      return sum + originalPrice;
    }, 0);

    let totalDiscountAmount = 0;
    allDiscounts.forEach((discount) => {
      totalDiscountAmount += discount.type === "percentage" ? sub * (discount.value / 100) : discount.value;
    });

    return {
      subtotal: sub,
      total: Math.max(0, sub - totalDiscountAmount),
    };
  }, [selectedProductsMap, allDiscounts, productsMap]);

  const handleRemoveDiscount = (discountId: string) => {
    onDiscountsChange(appliedDiscounts.filter((d) => d.id !== discountId));
  };

  const confirmation = useConfirmation();

  const handleCheckout = () => {
    const expiredItems: SubItem[] = [];
    const now = new Date();

    selectedProductsMap.forEach((group) => {
      group.items.forEach((item) => {
        if (item.expiredAt) {
          const expiredDate = new Date(item.expiredAt);
          if (expiredDate < now) {
            expiredItems.push(item);
          }
        }
      });
    });

    if (expiredItems.length > 0) {
      const itemList = expiredItems.map((item) => `- ${item.name}`).join("\n");
      confirmation.showConfirmation({
        title: "สินค้าหมดอายุ",
        message: `รายการสินค้าต่อไปนี้หมดอายุแล้ว กรุณาทำรายการใหม่:\n\n${itemList}`,
        type: "warning",
        confirmText: "ตกลง",
        showCancel: false,
      });
      return;
    }

    onOpenRetailPayment();
  };

  return (
    <div className="flex h-full flex-col rounded-lg bg-white p-2 shadow-md dark:bg-gray-800">
      {/* Barcode Input Section */}
      {onAddByBarcode && <BarcodeInput onAddByBarcode={onAddByBarcode} isLoading={isLoading} />}

      {/* Customer Information - Always Visible */}
      <div
        className={`mb-3 flex items-center gap-3 rounded-lg border p-3 transition-all ${
          currentCustomer
            ? "border-purple-200 bg-purple-50 dark:border-purple-800 dark:bg-purple-950/30"
            : "border-gray-200 bg-gray-50 dark:border-gray-700 dark:bg-gray-800/50"
        }`}
      >
        {currentCustomer ? (
          <CustomerAvatar customer={currentCustomer} sizeClass="h-12 w-12" textSizeClass="text-xl" />
        ) : (
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-gray-200 text-gray-500 dark:bg-gray-700 dark:text-gray-400">
            <FaUser className="text-xl" />
          </div>
        )}
        <div className="min-w-0 flex-1">
          {currentCustomer ? (
            <div className="flex flex-col gap-0.5">
              <div className="flex items-center justify-between">
                <p className="flex items-center gap-2 text-base font-medium text-purple-900 dark:text-purple-100">
                  <span className="truncate font-bold">{currentCustomer.name}</span>
                </p>
                {currentCustomer.customerPoint !== undefined && (
                  <span className="text-base font-medium text-purple-600 dark:text-purple-400">
                    {currentCustomer.customerPoint.toLocaleString()} แต้ม
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2 text-base text-purple-700 dark:text-purple-300">
                <span>{currentCustomer.memberId}</span>
                <span
                  className={`rounded-full bg-gradient-to-r border px-2 py-0.5 text-sm  text-white shadow-sm ${
                    (levelDetails && levelDetails[currentCustomer.tier]?.color) || "from-gray-400 to-gray-600"
                  }`}
                >
                  {currentCustomer.tier}
                </span>
              </div>
            </div>
          ) : (
            <div className="flex flex-col">
              <span className="text-sm font-bold text-gray-700 dark:text-gray-200">ลูกค้าทั่วไป</span>
              <span className="text-xs text-gray-500 dark:text-gray-400">ไม่ได้ระบุสมาชิก</span>
            </div>
          )}
        </div>
      </div>

      {/* Selling List */}
      <SellingList
        selectedProductsMap={selectedProductsMap}
        onUpdateCart={updateCart}
        productsMap={productsMap}
        onRemoveItem={onRemoveItem}
        onRenewItem={onRenewItem}
        onUpdateItem={onUpdateItem}
        isLoading={isLoading}
      />

      {/* Selling Summary */}
      <SellingSummary
        subtotal={subtotal}
        total={total}
        appliedDiscounts={appliedDiscounts}
        priceAdjustmentDiscounts={priceAdjustmentDiscounts}
        onRemoveDiscount={handleRemoveDiscount}
        onOpenPaymentModal={handleCheckout}
        isActionDisabled={selectedProductsMap.size === 0}
        hasActiveSession={hasActiveSession}
        isLoading={isLoading}
        vatRate={vatRate}
        setVatRate={setVatRate}
        vatMode={vatMode}
        setVatMode={setVatMode}
        withholdingTaxPercent={withholdingTaxPercent}
        setWithholdingTaxPercent={setWithholdingTaxPercent}
        withholdingTaxVatMode={withholdingTaxVatMode}
        setWithholdingTaxVatMode={setWithholdingTaxVatMode}
        isTaxInvoice={isTaxInvoice}
        setIsTaxInvoice={setIsTaxInvoice}
        isWithholdingTax={isWithholdingTax}
        setIsWithholdingTax={setIsWithholdingTax}
      />

      <ConfirmationModal
        isOpen={confirmation.isOpen}
        onClose={confirmation.hideConfirmation}
        title={confirmation.config.title}
        message={confirmation.config.message}
        type={confirmation.config.type}
        confirmText={confirmation.config.confirmText}
        cancelText={confirmation.config.cancelText}
        showCancel={confirmation.config.showCancel}
        onConfirm={confirmation.config.onConfirm}
      />
    </div>
  );
}
