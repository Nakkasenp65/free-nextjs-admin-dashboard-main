"use client";
import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Modal } from "@/components/ui/modal";
import Button from "@/components/ui/button/Button";
import InputField from "../(receipt)/InputField";
import { PosHistoryItem, StructuredAddress } from "../../types/Pos";
import PosAddressForm from "./PosAddressForm";
import { useConfirmation } from "../../hooks/useConfirmation";
import { FaUser, FaBox, FaFileInvoiceDollar, FaInfoCircle, FaSave, FaTimes } from "react-icons/fa";

interface EditHistoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  item: PosHistoryItem;
  onSave: (id: string, payload: Partial<PosHistoryItem>) => Promise<unknown>;
}

// Helper: Format ISO date string to YYYY-MM-DDTHH:mm for input[type="datetime-local"]
const formatDateForInput = (isoString: string) => {
  if (!isoString) return "";
  const date = new Date(isoString);
  const offset = date.getTimezoneOffset();
  const adjustedDate = new Date(date.getTime() - offset * 60 * 1000);
  return adjustedDate.toISOString().slice(0, 16);
};

export default function EditHistoryModal({ isOpen, onClose, item, onSave }: EditHistoryModalProps) {
  const [activeTab, setActiveTab] = useState<"general" | "customer" | "product" | "finance">("general");
  const [formData, setFormData] = useState<PosHistoryItem>(item);
  const [isSaving, setIsSaving] = useState(false);
  const confirmation = useConfirmation();

  // Sync state when item changes or modal opens
  useEffect(() => {
    if (isOpen) {
      // Deep copy to avoid mutating props directly
      setFormData(JSON.parse(JSON.stringify(item)));
    }
  }, [isOpen, item]);

  // --- Change Handlers ---

  // 1. Top-level fields
  const handleChange = (field: keyof PosHistoryItem, value: unknown) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  // 2. Customer fields
  const handleCustomerChange = (field: keyof PosHistoryItem["customer"], value: unknown) => {
    setFormData((prev) => ({
      ...prev,
      customer: { ...prev.customer, [field]: value },
    }));
  };

  // 3. Address fields
  const handleAddressChange = (field: keyof StructuredAddress, value: string) => {
    setFormData((prev) => {
      // Ensure address is an object before updating
      const currentAddress =
        typeof prev.customer.customerAddress === "string"
          ? { addressDetails: prev.customer.customerAddress, subdistrict: "", district: "", province: "", postcode: "" }
          : prev.customer.customerAddress || {
              addressDetails: "",
              subdistrict: "",
              district: "",
              province: "",
              postcode: "",
            };

      return {
        ...prev,
        customer: {
          ...prev.customer,
          customerAddress: { ...currentAddress, [field]: value },
        },
      };
    });
  };

  // 4. Product Array fields
  const handleProductChange = (index: number, field: string, value: unknown) => {
    const newProducts = [...formData.product];
    newProducts[index] = { ...newProducts[index], [field]: value };
    setFormData((prev) => ({ ...prev, product: newProducts }));
  };

  // 5. Payment Array fields
  const handlePaymentChange = (index: number, field: string, value: unknown) => {
    const newPayments = [...formData.paymentDetails];
    newPayments[index] = { ...newPayments[index], [field]: value };
    setFormData((prev) => ({ ...prev, paymentDetails: newPayments }));
  };

  // Save Action
  const handleSave = async () => {
    setIsSaving(true);
    try {
      const response = await onSave(item._id, formData);

      // Update local formData with the server response if available
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      if ((response as any)?.data) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        setFormData((response as any).data);
      }

      confirmation.showConfirmation({
        title: "บันทึกสำเร็จ",
        message: "แก้ไขข้อมูลเรียบร้อยแล้ว",
        type: "success",
        confirmText: "ตกลง",
        showCancel: false,
        onConfirm: onClose,
      });
    } catch (error) {
      console.error("Error saving history:", error);
      confirmation.showConfirmation({
        title: "เกิดข้อผิดพลาด",
        message: "ไม่สามารถบันทึกข้อมูลได้ กรุณาลองใหม่อีกครั้ง",
        type: "error",
        confirmText: "ตกลง",
        showCancel: false,
      });
    } finally {
      setIsSaving(false);
    }
  };

  const tabs = [
    { id: "general", label: "ข้อมูลทั่วไป", icon: FaInfoCircle },
    { id: "customer", label: "ลูกค้า", icon: FaUser },
    { id: "product", label: "รายการสินค้า", icon: FaBox },
    { id: "finance", label: "การเงิน & ภาษี", icon: FaFileInvoiceDollar },
  ];

  return (
    <Modal isOpen={isOpen} onClose={onClose} className="h-[90vh] w-full max-w-4xl" showCloseButton={false}>
      <div className="flex h-full flex-col">
        {/* --- Header --- */}
        <div className="flex flex-shrink-0 items-center justify-between border-b border-gray-200 px-6 py-4 dark:border-gray-700 dark:bg-gray-900">
          <div className="flex items-center gap-3">
            <div className="rounded-lg bg-blue-100 p-2 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400">
              <FaFileInvoiceDollar size={20} />
            </div>
            <div>
              <h3 className="text-xl font-bold text-gray-900 dark:text-white">แก้ไขรายละเอียดการขาย</h3>
              <p className="text-xs text-gray-500 dark:text-gray-400">ID: {formData._id}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-full p-2 text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-600 dark:hover:bg-gray-800 dark:hover:text-gray-200"
          >
            <FaTimes size={20} />
          </button>
        </div>

        {/* --- Tabs --- */}
        <div className="flex flex-shrink-0 overflow-x-auto border-b border-gray-200 bg-gray-50 px-6 dark:border-gray-700 dark:bg-gray-900/50">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as typeof activeTab)}
              className={`flex items-center gap-2 border-b-2 px-4 py-3 text-sm font-medium whitespace-nowrap transition-colors ${
                activeTab === tab.id
                  ? "border-blue-600 text-blue-600 dark:border-blue-400 dark:text-blue-400"
                  : "border-transparent text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200"
              }`}
            >
              <tab.icon />
              {tab.label}
            </button>
          ))}
        </div>

        {/* --- Content (Scrollable) --- */}
        <div className="min-h-0 flex-1 overflow-y-auto bg-white p-6 dark:bg-gray-900">
          <AnimatePresence mode="wait">
            {/* TAB 1: GENERAL */}
            {activeTab === "general" && (
              <motion.div
                key="general"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                transition={{ duration: 0.3 }}
                className="grid grid-cols-1 gap-6 md:grid-cols-2"
              >
                <div className="space-y-4 md:col-span-2">
                  <h4 className="border-b pb-2 text-sm font-bold text-gray-900 dark:border-gray-700 dark:text-white">
                    เอกสารและวันที่
                  </h4>
                </div>

                <InputField
                  label="Document ID"
                  value={formData.documentId}
                  onChange={(e) => handleChange("documentId", e.target.value)}
                />
                <InputField
                  label="Tax Document ID"
                  value={formData.taxDocumentId || ""}
                  onChange={(e) => handleChange("taxDocumentId", e.target.value)}
                />

                <div className="space-y-1">
                  <label className="text-xs font-medium text-gray-700 uppercase dark:text-gray-300">
                    วันที่ทำรายการ
                  </label>
                  <input
                    type="datetime-local"
                    value={formatDateForInput(formData.createdAt)}
                    onChange={(e) => handleChange("createdAt", new Date(e.target.value).toISOString())}
                    className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm transition-all outline-none focus:border-transparent focus:ring-2 focus:ring-blue-500 dark:border-gray-600 dark:bg-gray-800 dark:text-white"
                  />
                </div>

                <div className="md:col-span-2">
                  <label className="mb-1 block text-xs font-medium text-gray-700 uppercase dark:text-gray-300">
                    หมายเหตุ (Note)
                  </label>
                  <textarea
                    value={formData.note}
                    onChange={(e) => handleChange("note", e.target.value)}
                    rows={3}
                    className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm transition-all outline-none focus:border-transparent focus:ring-2 focus:ring-blue-500 dark:border-gray-600 dark:bg-gray-800 dark:text-white"
                    placeholder="ระบุหมายเหตุ..."
                  />
                </div>

                <div className="space-y-4 pt-4 md:col-span-2">
                  <h4 className="border-b pb-2 text-sm font-bold text-gray-900 dark:border-gray-700 dark:text-white">
                    คะแนนสะสม (Points)
                  </h4>
                </div>
                <div className="grid grid-cols-2 gap-4 md:col-span-2">
                  <InputField
                    label="แต้มที่ได้รับ"
                    type="number"
                    value={String(formData.receivedPoint)}
                    onChange={(e) => handleChange("receivedPoint", Number(e.target.value))}
                  />
                  <InputField
                    label="แต้มสะสมปัจจุบัน"
                    type="number"
                    value={String(formData.currentPoint)}
                    onChange={(e) => handleChange("currentPoint", Number(e.target.value))}
                  />
                </div>
              </motion.div>
            )}

            {/* TAB 2: CUSTOMER */}
            {activeTab === "customer" && (
              <motion.div
                key="customer"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                transition={{ duration: 0.3 }}
                className="space-y-6"
              >
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <InputField
                    label="ชื่อลูกค้า"
                    value={formData.customer.customerName}
                    onChange={(e) => handleCustomerChange("customerName", e.target.value)}
                  />
                  <InputField
                    label="เบอร์โทรศัพท์"
                    value={formData.customer.phone}
                    onChange={(e) => handleCustomerChange("phone", e.target.value)}
                  />
                  <div className="col-span-2">
                    <label className="mb-2 block text-xs font-medium text-gray-700 uppercase dark:text-gray-300">
                      ประเภทลูกค้า
                    </label>
                    <div className="flex gap-4 rounded-lg border bg-gray-50 p-3 dark:border-gray-700 dark:bg-gray-800">
                      {["individual", "company"].map((type) => (
                        <label key={type} className="flex cursor-pointer items-center gap-2">
                          <input
                            type="radio"
                            name="customerType"
                            checked={formData.customer.customerType === type}
                            onChange={() => handleCustomerChange("customerType", type)}
                            className="h-4 w-4 text-blue-600 focus:ring-blue-500"
                          />
                          <span className="text-sm font-medium text-gray-700 capitalize dark:text-gray-300">
                            {type}
                          </span>
                        </label>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="rounded-xl border border-gray-200 bg-gray-50/50 p-5 dark:border-gray-700 dark:bg-gray-800/50">
                  <h4 className="mb-4 flex items-center gap-2 text-sm font-bold text-gray-800 dark:text-white">
                    <FaUser size={14} /> ที่อยู่ลูกค้า
                  </h4>
                  <PosAddressForm
                    addressData={
                      typeof formData.customer.customerAddress === "string"
                        ? {
                            addressDetails: formData.customer.customerAddress,
                            subdistrict: "",
                            district: "",
                            province: "",
                            postcode: "",
                          }
                        : formData.customer.customerAddress || {
                            addressDetails: "",
                            subdistrict: "",
                            district: "",
                            province: "",
                            postcode: "",
                          }
                    }
                    onAddressChange={handleAddressChange}
                    variants="compact"
                  />
                </div>
              </motion.div>
            )}

            {/* TAB 3: PRODUCT */}
            {activeTab === "product" && (
              <motion.div
                key="product"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                transition={{ duration: 0.3 }}
                className="space-y-4"
              >
                {formData.product.map((prod, index) => (
                  <div
                    key={index}
                    className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm transition-all hover:shadow-md dark:border-gray-700 dark:bg-gray-800"
                  >
                    <div className="mb-3 flex items-center justify-between border-b border-gray-100 pb-2 dark:border-gray-700">
                      <span className="flex items-center gap-2 font-bold text-blue-600 dark:text-blue-400">
                        <FaBox /> สินค้า #{index + 1}
                      </span>
                      <span className="font-mono text-xs text-gray-400">{prod.productId}</span>
                    </div>
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                      <div className="md:col-span-2">
                        <InputField
                          label="ชื่อสินค้า"
                          value={prod.name}
                          onChange={(e) => handleProductChange(index, "name", e.target.value)}
                        />
                      </div>
                      <div className="grid grid-cols-3 gap-3 rounded-lg bg-gray-50 p-3 md:col-span-2 dark:bg-gray-900/50">
                        <InputField
                          label="ราคาปลีก (Stock)"
                          type="number"
                          value={String(prod.stockPrice)}
                          onChange={(e) => handleProductChange(index, "stockPrice", Number(e.target.value))}
                        />
                        <InputField
                          label="ราคาขาย (Sold)"
                          type="number"
                          value={String(prod.soldPrice)}
                          onChange={(e) => handleProductChange(index, "soldPrice", Number(e.target.value))}
                        />
                        <InputField
                          label="ส่วนลด (Discount)"
                          type="number"
                          value={String(prod.discountAmount)}
                          onChange={(e) => handleProductChange(index, "discountAmount", Number(e.target.value))}
                        />
                      </div>
                      <div className="md:col-span-2">
                        <InputField
                          label="Barcode"
                          value={prod.barcode}
                          onChange={(e) => handleProductChange(index, "barcode", e.target.value)}
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </motion.div>
            )}

            {/* TAB 4: FINANCE & TAX */}
            {activeTab === "finance" && (
              <motion.div
                key="finance"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                transition={{ duration: 0.3 }}
                className="space-y-6"
              >
                {/* Totals Section */}
                <div className="rounded-xl border border-blue-100 bg-blue-50 p-5 dark:border-blue-800 dark:bg-blue-900/20">
                  <h4 className="mb-3 text-sm font-bold text-blue-800 dark:text-blue-300">สรุปยอดเงิน (Totals)</h4>
                  <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
                    <InputField
                      label="Subtotal"
                      type="number"
                      value={String(formData.subtotal)}
                      onChange={(e) => handleChange("subtotal", Number(e.target.value))}
                    />
                    <InputField
                      label="Discount Amount"
                      type="number"
                      value={String(formData.discountAmount)}
                      onChange={(e) => handleChange("discountAmount", Number(e.target.value))}
                    />
                    <InputField
                      label="Price Before VAT"
                      type="number"
                      value={String(formData.priceBeforeVat)}
                      onChange={(e) => handleChange("priceBeforeVat", Number(e.target.value))}
                    />
                    <div className="relative">
                      <InputField
                        label="Total Amount"
                        type="number"
                        value={String(formData.totalAmount)}
                        onChange={(e) => handleChange("totalAmount", Number(e.target.value))}
                        className="border-green-200 bg-green-50 font-bold text-green-600"
                      />
                    </div>
                  </div>
                </div>

                {/* Tax Settings Section */}
                <div className="rounded-xl border border-gray-200 p-5 dark:border-gray-700">
                  <h4 className="mb-4 border-b pb-2 text-sm font-bold text-gray-800 dark:border-gray-700 dark:text-white">
                    การตั้งค่าภาษี (Tax Settings)
                  </h4>
                  <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                    {/* VAT Config */}
                    <div className="space-y-3 rounded-lg bg-gray-50 p-3 dark:bg-gray-800">
                      <label className="text-xs font-bold text-gray-500 uppercase">Value Added Tax (VAT)</label>
                      <div>
                        <label className="mb-1 block text-xs font-medium text-gray-700 dark:text-gray-300">
                          Tax Invoice
                        </label>
                        <select
                          value={formData.isTaxInvoice ? "true" : "false"}
                          onChange={(e) => handleChange("isTaxInvoice", e.target.value === "true")}
                          className="w-full rounded-lg border border-gray-300 p-2 text-sm dark:border-gray-600 dark:bg-gray-700 dark:text-white"
                        >
                          <option value="true">ออกใบกำกับ (True)</option>
                          <option value="false">ไม่ออก (False)</option>
                        </select>
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-medium text-gray-700 dark:text-gray-300">
                          VAT Mode
                        </label>
                        <select
                          value={formData.vatMode}
                          onChange={(e) => handleChange("vatMode", e.target.value)}
                          className="w-full rounded-lg border border-gray-300 p-2 text-sm dark:border-gray-600 dark:bg-gray-700 dark:text-white"
                        >
                          <option value="included">Included</option>
                          <option value="excluded">Excluded</option>
                          <option value="off">Off</option>
                        </select>
                      </div>
                      <InputField
                        label="VAT Percent (%)"
                        type="number"
                        value={String(formData.vatPercent)}
                        onChange={(e) => handleChange("vatPercent", Number(e.target.value))}
                      />
                      <InputField
                        label="VAT Amount (฿)"
                        type="number"
                        value={String(formData.vatAmount)}
                        onChange={(e) => handleChange("vatAmount", Number(e.target.value))}
                      />
                    </div>

                    {/* WHT Config */}
                    <div className="space-y-3 rounded-lg bg-gray-50 p-3 dark:bg-gray-800">
                      <label className="text-xs font-bold text-gray-500 uppercase">Withholding Tax (WHT)</label>
                      <div>
                        <label className="mb-1 block text-xs font-medium text-gray-700 dark:text-gray-300">
                          WHT Mode
                        </label>
                        <select
                          value={formData.withholdingTaxMode}
                          onChange={(e) => handleChange("withholdingTaxMode", e.target.value)}
                          className="w-full rounded-lg border border-gray-300 p-2 text-sm dark:border-gray-600 dark:bg-gray-700 dark:text-white"
                        >
                          <option value="pre-vat">Pre-VAT</option>
                          <option value="post-vat">Post-VAT</option>
                          <option value="off">Off</option>
                        </select>
                      </div>
                      <InputField
                        label="WHT Percent (%)"
                        type="number"
                        value={String(formData.withholdingTaxPercent)}
                        onChange={(e) => handleChange("withholdingTaxPercent", Number(e.target.value))}
                      />
                      <InputField
                        label="WHT Amount (฿)"
                        type="number"
                        value={String(formData.whtAmount)}
                        onChange={(e) => handleChange("whtAmount", Number(e.target.value))}
                      />
                    </div>
                  </div>
                </div>

                {/* Payments Section */}
                <div className="space-y-3">
                  <h4 className="flex items-center gap-2 text-sm font-bold text-gray-800 dark:text-white">
                    <FaFileInvoiceDollar /> รายการชำระเงิน (Payment Details)
                  </h4>
                  {formData.paymentDetails.map((payment, index) => (
                    <div
                      key={index}
                      className="flex flex-col items-end gap-3 rounded-lg border border-gray-200 bg-white p-4 md:flex-row dark:border-gray-700 dark:bg-gray-800"
                    >
                      <div className="w-full md:flex-1">
                        <label className="mb-1 block text-xs font-medium text-gray-500 uppercase">Method</label>
                        <select
                          value={payment.method}
                          onChange={(e) => handlePaymentChange(index, "method", e.target.value)}
                          className="w-full rounded-md border border-gray-300 p-2 text-sm dark:border-gray-600 dark:bg-gray-700 dark:text-white"
                        >
                          <option value="CASH">CASH</option>
                          <option value="TRANSFER">TRANSFER</option>
                          <option value="CREDIT_CARD">CREDIT CARD</option>
                          <option value="PROMPTPAY">PROMPTPAY</option>
                          <option value="ONLINE">ONLINE</option>
                        </select>
                      </div>
                      <div className="w-full md:flex-1">
                        <InputField
                          label="Amount"
                          type="number"
                          value={String(payment.amount)}
                          onChange={(e) => handlePaymentChange(index, "amount", Number(e.target.value))}
                        />
                      </div>
                      <div className="w-full md:flex-1">
                        <InputField
                          label="Tendered"
                          type="number"
                          value={String(payment.tendered || 0)}
                          onChange={(e) => handlePaymentChange(index, "tendered", Number(e.target.value))}
                        />
                      </div>
                      <div className="w-full md:flex-1">
                        <InputField
                          label="Change"
                          type="number"
                          value={String(payment.change || 0)}
                          onChange={(e) => handlePaymentChange(index, "change", Number(e.target.value))}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* --- Footer Actions --- */}
        <div className="flex items-center justify-end gap-3 border-t border-gray-200 p-4 dark:border-gray-700 dark:bg-gray-900">
          <Button variant="outline" onClick={onClose} disabled={isSaving}>
            ยกเลิก
          </Button>
          <Button
            variant="primary"
            onClick={handleSave}
            disabled={isSaving}
            className="flex items-center gap-2 bg-blue-600 px-6 hover:bg-blue-700"
          >
            {isSaving ? (
              <span className="flex items-center gap-2">
                <div className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent"></div>
                กำลังบันทึก...
              </span>
            ) : (
              <>
                <FaSave /> บันทึกการแก้ไข
              </>
            )}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
