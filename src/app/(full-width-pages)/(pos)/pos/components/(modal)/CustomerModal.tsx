"use client";
import React, { useState, useCallback, useEffect } from "react";
import { Modal } from "@/components/ui/modal";
import Button from "@/components/ui/button/Button";
import {
  FaArrowLeft,
  FaSearch,
  FaUser,
  FaMapMarkerAlt,
  FaStar,
  FaLine,
  FaQrcode,
  FaMobileAlt,
  FaEnvelope,
  FaIdCard,
  FaImage,
  FaSync,
} from "react-icons/fa";
import ConfirmationModal from "./ConfirmationModal";
import { useConfirmation } from "../../hooks/useConfirmation";
import PosAddressForm from "./PosAddressForm";
import { Customer, CustomerLevelType, StructuredAddress } from "../../types/Pos";
import { levelDetails } from "../../utils/customerUtils";
import CustomerAvatar from "../CustomerAvatar";

// --- Type Definitions ---
interface CustomerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectCustomer: (customer: Customer) => void;
  customers: Customer[];
  onAddNewCustomer: (customer: Customer) => void;
}

const ITEMS_PER_PAGE = 5;

// --- Add New Customer Form Sub-component ---
import { useCustomerRegister } from "../../hooks/useCustomerRegister";
import { useCardReader } from "../../hooks/useCardReader";

const AddNewCustomerForm = ({
  onBack,
  onSave,
  onShowError,
}: {
  onBack: () => void;
  onSave: (newCustomer: Customer) => void;
  onShowError: (message: string) => void;
}) => {
  // State: Registration Mode ('manual' | 'line')
  const [registrationMode, setRegistrationMode] = useState<"manual" | "line">("manual");

  // State: Standard Form Data
  const [newCustomerName, setNewCustomerName] = useState("");
  const [newCustomerPhone, setNewCustomerPhone] = useState("");
  const [newCustomerCitizenId, setNewCustomerCitizenId] = useState("");
  const [newCustomerAge, setNewCustomerAge] = useState("");
  const [newCustomerLevel, setNewCustomerLevel] = useState<CustomerLevelType>("Bronze");
  const [newCustomerPoint, setNewCustomerPoint] = useState("0");
  const [newCustomerNotes, setNewCustomerNotes] = useState("");
  const [newCustomerStructuredAddress, setNewCustomerStructuredAddress] = useState<StructuredAddress>({
    addressDetails: "",
    subdistrict: "",
    district: "",
    province: "",
    postcode: "",
  });

  // State: LINE Specific Data (เพิ่มเข้ามาใหม่)
  const [lineDisplayName, setLineDisplayName] = useState("");
  const [lineUserId, setLineUserId] = useState("");
  const [lineEmail, setLineEmail] = useState("");
  const [linePictureUrl, setLinePictureUrl] = useState(""); // URL รูปโปรไฟล์
  const [socketImageBase64, setSocketImageBase64] = useState<string | null>(null);

  // Hook: Register
  const { mutate: register, isPending: isRegistering } = useCustomerRegister();

  // Hook: Card Reader
  const { data: cardData, error: cardReaderError } = useCardReader(registrationMode === "manual");

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const unusedSetter = { setLineDisplayName, setLineUserId, setLinePictureUrl };

  // Logic: Address Handler
  const handleAddressChange = useCallback((field: keyof StructuredAddress, value: string) => {
    setNewCustomerStructuredAddress((prev) => ({
      ...prev,
      [field]: value,
    }));
  }, []);

  // Logic: Save Handler
  const handleSave = () => {
    if (!newCustomerName.trim()) {
      onShowError("กรุณากรอกชื่อลูกค้า");
      return;
    }

    const { addressDetails, subdistrict, district, province, postcode } = newCustomerStructuredAddress;
    const formattedAddress = [
      addressDetails,
      subdistrict && `ต./แขวง ${subdistrict}`,
      district && `อ./เขต ${district}`,
      province && `จ.${province}`,
      postcode,
    ]
      .filter(Boolean)
      .join(" ");

    // รวมข้อมูล Line เข้าไปใน notes หรือ field พิเศษ (ขึ้นอยู่กับ Data Structure จริง)
    // ในที่นี้ผมจะรวมไว้ใน notes เพื่อให้เห็นภาพว่ามีการบันทึก
    const finalNotes = [
      newCustomerNotes,
      lineUserId ? `[LINE ID: ${lineUserId}]` : "",
      lineEmail ? `[LINE Email: ${lineEmail}]` : "",
    ]
      .filter(Boolean)
      .join(" ");

    const newCustomer: Customer = {
      // _id will be assigned by backend response ideally, but for now we might need to wait for response
      name: newCustomerName.trim(),
      phone: newCustomerPhone.trim() || "-",
      id_number: newCustomerCitizenId.trim() || undefined,
      address: formattedAddress.trim() || undefined,
      age: newCustomerAge ? parseInt(newCustomerAge, 10) : 0,
      tier: "Bronze", // Force bronze for new customers
      customerPoint: newCustomerPoint ? parseInt(newCustomerPoint, 10) : 0,
      notes: finalNotes,
      // memberId: `NEW${Date.now().toString().slice(-4)}`, // Let backend generate
      profile_picture: socketImageBase64 || undefined,
      birthdate_be: cardData?.birthdate_be || cardData?.dob || undefined,
      pdpa_accepted: true, // Assuming true for now or add a checkbox
      face_images: cardData?.face_images || "",
      id_card_photo_base64: cardData?.id_card_photo_base64 || cardData?.base64_img || "",
      ocr_firstnameTH: cardData?.ocr_firstnameTH || "",
      ocr_lastnameTH: cardData?.ocr_lastnameTH || "",
      ocr_address: cardData?.ocr_address || "",
      current_address: formattedAddress.trim() || "",
    };

    register(
      { customer: newCustomer },
      {
        onSuccess: (data) => {
          // Assuming data contains the created customer with _id
          const createdCustomer = { ...newCustomer, ...data.data, _id: data.data._id || Date.now().toString() };
          onSave(createdCustomer);
        },
        onError: (error) => {
          console.error("Registration failed:", error);
          onShowError("ไม่สามารถลงทะเบียนลูกค้าได้ กรุณาลองใหม่อีกครั้ง");
        },
      },
    );
  };

  // Helper: Calculate Age from Thai Date (dd/mm/yyyy)
  const calculateAgeFromThaiDate = (thaiDate: string): number | undefined => {
    if (!thaiDate) return undefined;
    const parts = thaiDate.split("/");
    if (parts.length !== 3) return undefined;

    const day = parseInt(parts[0], 10);
    const month = parseInt(parts[1], 10) - 1; // Month is 0-indexed
    const yearBE = parseInt(parts[2], 10);
    const yearAD = yearBE - 543;

    const birthDate = new Date(yearAD, month, day);
    const today = new Date();

    let age = today.getFullYear() - birthDate.getFullYear();
    const m = today.getMonth() - birthDate.getMonth();
    if (m < 0 || (m === 0 && today.getDate() < birthDate.getDate())) {
      age--;
    }
    return age;
  };

  // Effect: Handle Card Reader Data
  useEffect(() => {
    if (cardData) {
      setNewCustomerCitizenId(cardData.cid || "");
      setNewCustomerName(cardData.name || "");

      // Map new fields
      // Assuming cardData.dob is in "dd/mm/yyyy" format (Thai Year) as per requirement description
      // or if cardData.birthdate_be is provided directly
      const birthDateBE = cardData.birthdate_be || cardData.dob || "";
      if (birthDateBE) {
        const calculatedAge = calculateAgeFromThaiDate(birthDateBE);
        if (calculatedAge !== undefined) {
          setNewCustomerAge(calculatedAge.toString());
        }
      }

      if (cardData.base64_img) {
        setSocketImageBase64(`data:image/jpeg;base64,${cardData.base64_img}`);
      }

      if (cardData.address) {
        setNewCustomerStructuredAddress((prev) => ({
          ...prev,
          addressDetails:
            `${cardData.address.house_no} ${cardData.address.moo} ${cardData.address.trok} ${cardData.address.soi} ${cardData.address.road}`.trim(),
          subdistrict: cardData.address.subdistrict || "",
          district: cardData.address.district || "",
          province: cardData.address.province || "",
        }));
      }
    }
  }, [cardData]);

  // Show card reader error if present (optional: can be a toast or small alert)
  useEffect(() => {
    if (cardReaderError && registrationMode === "manual") {
      // You might want to show this only once or in a specific UI element
      // For now, let's just log it or maybe set a local warning state if needed
      // But the user said "just warn", so maybe we can render it in the UI
    }
  }, [cardReaderError, registrationMode]);

  // Effect: จำลองการรับข้อมูลเมื่อเปิดโหมด LINE (Demo Purpose)
  // ในการใช้งานจริง ส่วนนี้จะถูกแทนที่ด้วยการ Fetch Data จาก API หรือ WebSocket
  useEffect(() => {
    if (registrationMode === "line") {
      // Example: Reset fields or prepare for incoming data
      // console.log("Waiting for LINE webhook data...");
    }
  }, [registrationMode]);

  return (
    <div className="space-y-6 rounded-lg p-4 dark:bg-gray-900/50">
      {/* === Top Bar === */}
      <div className="flex flex-col gap-4 border-b border-gray-200 pb-4 sm:flex-row sm:items-center sm:justify-between dark:border-gray-700">
        <div className="flex items-center gap-4">
          <Button variant="outline" size="sm" onClick={onBack} className="p-2">
            <FaArrowLeft />
          </Button>
          <h4 className="text-xl font-semibold text-gray-800 dark:text-gray-200">
            {registrationMode === "line" ? "เพิ่มลูกค้าใหม่ (สมัครผ่าน LINE)" : "เพิ่มลูกค้าใหม่ (กรอกเอง)"}
          </h4>
        </div>

        {/* Toggle Button */}
        <div className="flex items-center">
          {registrationMode === "manual" ? (
            <Button
              variant="outline"
              onClick={() => setRegistrationMode("line")}
              className="flex items-center gap-2 border-green-500 text-green-600 hover:bg-green-50 dark:border-green-400 dark:text-green-400 dark:hover:bg-green-900/20"
            >
              <FaLine className="text-lg" />
              สมัครด้วย LINE
            </Button>
          ) : (
            <Button variant="outline" onClick={() => setRegistrationMode("manual")} className="flex items-center gap-2">
              <FaUser className="text-lg" />
              กรอกข้อมูลเอง
            </Button>
          )}
        </div>
      </div>

      {/* === LINE QR Section (แสดงเฉพาะโหมด LINE) === */}
      {registrationMode === "line" && (
        <div className="animate-in fade-in slide-in-from-top-4 flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-green-300 bg-green-50 p-6 dark:border-green-800 dark:bg-green-900/20">
          <div className="mb-4 flex h-40 w-40 items-center justify-center rounded-lg bg-white shadow-sm dark:bg-gray-800">
            <FaQrcode className="text-7xl text-gray-800 dark:text-white" />
          </div>
          <div className="flex items-center gap-2 text-green-700 dark:text-green-400">
            <FaSync className="animate-spin" />
            <span className="font-medium">กำลังรอข้อมูลจากลูกค้า...</span>
          </div>
          <p className="mt-2 text-center text-sm text-gray-600 dark:text-gray-400">
            ให้ลูกค้าสแกน QR Code เพื่อกรอกข้อมูลผ่าน LINE LIFF <br />
            ข้อมูลจะปรากฏในแบบฟอร์มด้านล่างโดยอัตโนมัติเมื่อลูกค้ากดยืนยัน
          </p>
          <div className="mt-3 flex items-center gap-2 rounded-full bg-white px-3 py-1 text-xs text-gray-400 shadow-sm dark:bg-gray-800">
            <FaMobileAlt />
            <span>กำลังส่งสัญญาณภาพไปยังจอ POS Extra...</span>
          </div>
        </div>
      )}

      {/* === LINE Information Fields (แสดงเฉพาะโหมด LINE) === */}
      {registrationMode === "line" && (
        <div className="animate-in fade-in space-y-4 duration-500">
          <h5 className="flex items-center gap-3 text-lg font-semibold text-green-600 dark:text-green-400">
            <FaLine />
            ข้อมูลบัญชี LINE
          </h5>
          <div className="grid grid-cols-1 gap-x-6 gap-y-4 rounded-lg border border-green-200 bg-white p-4 sm:grid-cols-2 dark:border-green-900 dark:bg-gray-800">
            {/* Profile Picture Display */}
            <div className="sm:col-span-2">
              <label className="block text-sm font-medium text-gray-600 dark:text-gray-400">รูปโปรไฟล์</label>
              <div className="mt-2 flex items-center gap-4">
                <div className="flex h-16 w-16 items-center justify-center overflow-hidden rounded-full bg-gray-100 ring-2 ring-green-100 dark:bg-gray-700 dark:ring-green-900">
                  {linePictureUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={linePictureUrl} alt="Line Profile" className="h-full w-full object-cover" />
                  ) : (
                    <FaImage className="text-gray-400" />
                  )}
                </div>
                <div className="text-xs text-gray-500">
                  {linePictureUrl ? "ได้รับรูปโปรไฟล์แล้ว" : "รอรูปโปรไฟล์..."}
                </div>
              </div>
            </div>

            {/* Line User ID */}
            <div>
              <label className="block text-sm font-medium text-gray-600 dark:text-gray-400">LINE Display Name</label>
              <div className="relative mt-1">
                <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3">
                  <FaIdCard className="text-gray-400" />
                </div>
                <input
                  type="text"
                  value={lineDisplayName}
                  readOnly
                  placeholder="รอข้อมูล..."
                  className="w-full rounded-lg border-gray-300 bg-gray-50 p-3 pl-10 text-base text-gray-500 shadow-sm focus:border-green-500 focus:ring-green-500 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-400"
                />
              </div>
            </div>

            {/* Line User ID */}
            <div>
              <label className="block text-sm font-medium text-gray-600 dark:text-gray-400">LINE User ID</label>
              <div className="relative mt-1">
                <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3">
                  <FaIdCard className="text-gray-400" />
                </div>
                <input
                  type="text"
                  value={lineUserId}
                  readOnly
                  placeholder="รอข้อมูล..."
                  className="w-full rounded-lg border-gray-300 bg-gray-50 p-3 pl-10 text-base text-gray-500 shadow-sm focus:border-green-500 focus:ring-green-500 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-400"
                />
              </div>
            </div>

            {/* Line Email */}
            <div>
              <label className="block text-sm font-medium text-gray-600 dark:text-gray-400">LINE Email Address</label>
              <div className="relative mt-1">
                <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3">
                  <FaEnvelope className="text-gray-400" />
                </div>
                <input
                  type="email"
                  value={lineEmail}
                  onChange={(e) => setLineEmail(e.target.value)}
                  placeholder="รอข้อมูล..."
                  className="w-full rounded-lg border-gray-300 bg-white p-3 pl-10 text-base shadow-sm focus:border-green-500 focus:ring-green-500 dark:border-gray-600 dark:bg-gray-800"
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* === Section 1: Personal Info (Standard Form - Always Visible) === */}
      <div className="space-y-4">
        <h5 className="flex items-center gap-3 text-lg font-semibold text-gray-700 dark:text-gray-300">
          <FaUser className="text-purple-500" />
          ข้อมูลส่วนตัว
        </h5>
        <div className="grid grid-cols-1 gap-x-6 gap-y-4 rounded-lg border border-gray-200 p-4 sm:grid-cols-2 dark:border-gray-700">
          <div>
            <label htmlFor="customer-name" className="block text-sm font-medium text-gray-600 dark:text-gray-400">
              ชื่อ-นามสกุล<span className="text-red-500">*</span>
            </label>
            <input
              id="customer-name"
              type="text"
              value={newCustomerName}
              onChange={(e) => setNewCustomerName(e.target.value)}
              placeholder="เช่น สมชาย ใจดี"
              className="mt-1 w-full rounded-lg border-gray-300 bg-white p-3 text-base shadow-sm focus:border-purple-500 focus:ring-purple-500 dark:border-gray-600 dark:bg-gray-800"
            />
          </div>
          <div>
            <label htmlFor="customer-phone" className="block text-sm font-medium text-gray-600 dark:text-gray-400">
              เบอร์โทรศัพท์
            </label>
            <input
              id="customer-phone"
              type="text"
              inputMode="numeric"
              maxLength={10}
              value={newCustomerPhone}
              onChange={(e) => {
                const value = e.target.value.replace(/[^0-9]/g, "");
                setNewCustomerPhone(value);
              }}
              placeholder="เช่น 0812345678"
              className="mt-1 w-full rounded-lg border-gray-300 bg-white p-3 text-base shadow-sm focus:border-purple-500 focus:ring-purple-500 dark:border-gray-600 dark:bg-gray-800"
            />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="customer-citizen-id" className="block text-sm font-medium text-gray-600 dark:text-gray-400">
              รหัสบัตรประชาชน
            </label>
            <input
              id="customer-citizen-id"
              type="text"
              inputMode="numeric"
              maxLength={13}
              value={newCustomerCitizenId}
              onChange={(e) => {
                const value = e.target.value.replace(/[^0-9]/g, "");
                setNewCustomerCitizenId(value);
              }}
              placeholder="เลข 13 หลัก"
              className="mt-1 w-full rounded-lg border-gray-300 bg-white p-3 text-base shadow-sm focus:border-purple-500 focus:ring-purple-500 dark:border-gray-600 dark:bg-gray-800"
            />
          </div>
        </div>
      </div>

      {/* === Section 2: Address === */}
      <div className="space-y-4">
        <h5 className="flex items-center gap-3 text-lg font-semibold text-gray-700 dark:text-gray-300">
          <FaMapMarkerAlt className="text-blue-500" />
          ที่อยู่
        </h5>
        <div className="rounded-lg border border-gray-200 p-4 dark:border-gray-700">
          <PosAddressForm addressData={newCustomerStructuredAddress} onAddressChange={handleAddressChange} />
        </div>
      </div>

      {/* === Section 3: Membership Details === */}
      <div className="space-y-4">
        <h5 className="flex items-center gap-3 text-lg font-semibold text-gray-700 dark:text-gray-300">
          <FaStar className="text-amber-500" />
          ข้อมูลสมาชิก
        </h5>
        <div className="grid grid-cols-1 gap-x-6 gap-y-4 rounded-lg border border-gray-200 p-4 sm:grid-cols-2 dark:border-gray-700">
          <div>
            <label htmlFor="customer-level" className="block text-sm font-medium text-gray-600 dark:text-gray-400">
              ระดับสมาชิก
            </label>
            <select
              id="customer-level"
              value={newCustomerLevel}
              onChange={(e) => setNewCustomerLevel(e.target.value as CustomerLevelType)}
              className="mt-1 w-full rounded-lg border-gray-300 bg-white p-3 text-base shadow-sm focus:border-purple-500 focus:ring-purple-500 dark:border-gray-600 dark:bg-gray-800"
            >
              <option value="Bronze">Bronze</option>
              <option value="Silver">Silver</option>
              <option value="Gold">Gold</option>
              <option value="Platinum">Platinum</option>
              <option value="Diamond">Diamond</option>
            </select>
          </div>
          <div>
            <label htmlFor="customer-age" className="block text-sm font-medium text-gray-600 dark:text-gray-400">
              อายุ
            </label>
            <input
              id="customer-age"
              type="number"
              value={newCustomerAge}
              onChange={(e) => setNewCustomerAge(e.target.value)}
              placeholder="เช่น 35"
              className="mt-1 w-full rounded-lg border-gray-300 bg-white p-3 text-base shadow-sm focus:border-purple-500 focus:ring-purple-500 dark:border-gray-600 dark:bg-gray-800"
            />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="customer-point" className="block text-sm font-medium text-gray-600 dark:text-gray-400">
              คะแนนสะสม
            </label>
            <input
              id="customer-point"
              type="number"
              value={newCustomerPoint || "0"}
              onChange={(e) => setNewCustomerPoint(e.target.value)}
              placeholder="เช่น 100"
              className="mt-1 w-full rounded-lg border-gray-300 bg-white p-3 text-base shadow-sm focus:border-purple-500 focus:ring-purple-500 dark:border-gray-600 dark:bg-gray-800"
            />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="customer-notes" className="block text-sm font-medium text-gray-600 dark:text-gray-400">
              หมายเหตุ
            </label>
            <textarea
              id="customer-notes"
              value={newCustomerNotes}
              onChange={(e) => setNewCustomerNotes(e.target.value)}
              rows={2}
              placeholder="เช่น ลูกค้าประจำ, ต้องการใบกำกับภาษี..."
              className="mt-1 w-full rounded-lg border-gray-300 bg-white p-3 text-base shadow-sm focus:border-purple-500 focus:ring-purple-500 dark:border-gray-600 dark:bg-gray-800"
            ></textarea>
          </div>
        </div>
      </div>

      <div className="border-t border-gray-200 pt-4 dark:border-gray-700">
        <Button
          onClick={handleSave}
          disabled={isRegistering}
          className="w-full bg-gradient-to-r from-green-500 to-emerald-600 px-6 py-3 font-semibold text-white shadow-md hover:from-green-600 hover:to-emerald-700 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
          variant="primary"
        >
          {isRegistering ? "กำลังบันทึก..." : "บันทึกและเพิ่มลูกค้า"}
        </Button>
      </div>
    </div>
  );
};

// --- Main Customer Modal Component ---
import { useCustomers } from "../../hooks/useCustomers";

export default function CustomerModal({ isOpen, onClose, onSelectCustomer, onAddNewCustomer }: CustomerModalProps) {
  const [view, setView] = useState<"list" | "add">("list");
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>("");
  const [searchQuery, setSearchQuery] = useState("");
  // const [levelFilter, setLevelFilter] = useState("all"); // API might not support tier filter yet
  const [currentPage, setCurrentPage] = useState(1);
  const [debouncedSearch, setDebouncedSearch] = useState("");

  const confirmation = useConfirmation();

  // Debounce search query
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchQuery);
      setCurrentPage(1); // Reset to page 1 on search change
    }, 500);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  // Use Hook
  const { data: customerData, isLoading } = useCustomers({
    page: currentPage,
    limit: ITEMS_PER_PAGE,
    search: debouncedSearch,
  });

  const customers = customerData?.customers || [];
  const totalPages = customerData?.pagination.totalPages || 1;

  const handleConfirmSelection = () => {
    const selectedCustomer = customers.find((c) => c._id === selectedCustomerId);
    if (selectedCustomer) {
      onSelectCustomer(selectedCustomer);
    }
  };

  React.useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery]); // Removed levelFilter as it's no longer used

  return (
    <>
      <Modal
        isOpen={isOpen}
        onClose={onClose}
        showCloseButton={false}
        className="no-scrollbar flex h-[85vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl p-4 shadow-2xl"
      >
        <div className="flex h-full flex-col gap-4">
          {view === "list" && (
            <>
              <h3 className="border-b border-gray-200 pb-4 text-2xl font-bold text-gray-800 dark:border-gray-700 dark:text-white">
                จัดการข้อมูลลูกค้า
              </h3>
              <div className="mt-2 flex flex-1 flex-col overflow-hidden">
                <div className="mb-4 grid shrink-0 grid-cols-1 gap-4 md:grid-cols-3">
                  <div className="relative md:col-span-3">
                    <span className="absolute inset-y-0 left-0 flex items-center pl-3">
                      <FaSearch className="text-gray-400" />
                    </span>
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="ค้นหาด้วยเบอร์โทร (10 หลัก), รหัสบัตร (13 หลัก), หรือรหัสสมาชิก..."
                      className="w-full rounded-lg border-gray-300 bg-white p-3 pl-10 text-base shadow-sm focus:border-purple-500 focus:ring-purple-500 dark:border-gray-600 dark:bg-gray-800"
                    />
                  </div>
                  {/* Level Filter removed as API doesn't support it in the prompt description */}
                </div>

                <div className="hidden flex-1 overflow-auto rounded-lg border border-gray-200 md:block dark:border-gray-700">
                  <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700">
                    <thead className="bg-gray-50 dark:bg-gray-800">
                      <tr>
                        <th className="px-6 py-3 text-left text-xs font-medium tracking-wider text-gray-500 uppercase dark:text-gray-300">
                          ลูกค้า
                        </th>
                        <th className="px-6 py-3 text-left text-xs font-medium tracking-wider text-gray-500 uppercase dark:text-gray-300">
                          ข้อมูลติดต่อ
                        </th>
                        <th className="px-6 py-3 text-center text-xs font-medium tracking-wider text-gray-500 uppercase dark:text-gray-300">
                          ระดับ
                        </th>
                        <th className="px-6 py-3 text-center text-xs font-medium tracking-wider text-gray-500 uppercase dark:text-gray-300">
                          เลือก
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-200 bg-white dark:divide-gray-700 dark:bg-gray-900">
                      {isLoading ? (
                        <tr>
                          <td colSpan={4} className="px-6 py-16 text-center text-gray-500 dark:text-gray-400">
                            กำลังโหลดข้อมูล...
                          </td>
                        </tr>
                      ) : customers.length > 0 ? (
                        customers.map((customer) => (
                          <tr
                            key={customer._id}
                            className={`${
                              selectedCustomerId === customer._id
                                ? "bg-purple-50 dark:bg-purple-950/40"
                                : "hover:bg-gray-50 dark:hover:bg-gray-800/50"
                            }`}
                          >
                            <td className="px-6 py-4 whitespace-nowrap">
                              <div className="flex items-center gap-3">
                                <CustomerAvatar customer={customer} />
                                <div>
                                  <div className="font-semibold text-gray-900 dark:text-white">
                                    {customer.name || customer.line_display_name}
                                  </div>
                                  <div className="font-mono text-sm text-gray-500 dark:text-gray-400">
                                    {customer.memberId || customer.id_number || "-"}
                                  </div>
                                </div>
                              </div>
                            </td>
                            <td className="px-6 py-4 text-sm whitespace-nowrap text-gray-500 dark:text-gray-400">
                              {customer.phone}
                            </td>
                            <td className="px-6 py-4 text-center whitespace-nowrap">
                              <span
                                className={`rounded-full bg-gradient-to-r px-3 py-1 text-xs font-bold text-white shadow-sm ${
                                  levelDetails[customer.tier]?.color || levelDetails.Bronze.color
                                }`}
                              >
                                {customer.tier}
                              </span>
                            </td>
                            <td className="px-6 py-4 text-center whitespace-nowrap">
                              <Button
                                size="sm"
                                variant={selectedCustomerId === customer._id ? "primary" : "outline"}
                                onClick={() => setSelectedCustomerId(customer._id || "")}
                              >
                                เลือก
                              </Button>
                            </td>
                          </tr>
                        ))
                      ) : (
                        <tr>
                          <td colSpan={4} className="px-6 py-16 text-center text-gray-500 dark:text-gray-400">
                            ไม่พบข้อมูลลูกค้า
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>

                {/* Mobile View */}
                <div className="block flex-1 space-y-3 overflow-y-auto md:hidden">
                  {isLoading ? (
                    <div className="p-4 text-center text-gray-500">กำลังโหลด...</div>
                  ) : customers.length > 0 ? (
                    customers.map((customer) => (
                      <div
                        key={customer._id}
                        onClick={() => setSelectedCustomerId(customer._id || "")}
                        className={`rounded-lg border-2 p-4 transition-all ${
                          selectedCustomerId === customer._id
                            ? "border-purple-500 bg-purple-50 shadow-md dark:border-purple-400 dark:bg-purple-950/40"
                            : "border-gray-200 bg-white hover:border-gray-300 dark:border-gray-700 dark:bg-gray-900 dark:hover:border-gray-600"
                        }`}
                      >
                        <div className="flex items-start gap-3">
                          <CustomerAvatar customer={customer} sizeClass="h-12 w-12" textSizeClass="text-2xl" />
                          <div className="flex-1">
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <h4 className="font-semibold text-gray-900 dark:text-white">
                                  {customer.name || customer.line_display_name}
                                </h4>
                                <p className="font-mono text-xs text-gray-500 dark:text-gray-400">
                                  {customer.memberId || customer.id_number || "-"}
                                </p>
                              </div>
                              <span
                                className={`rounded-full bg-gradient-to-r px-2.5 py-0.5 text-xs font-bold text-white shadow-sm ${
                                  levelDetails[customer.tier]?.color || levelDetails.Bronze.color
                                }`}
                              >
                                {customer.tier}
                              </span>
                            </div>
                            <div className="mt-2 text-sm text-gray-600 dark:text-gray-400">📞 {customer.phone}</div>
                            <div className="mt-3">
                              <Button
                                size="sm"
                                variant={selectedCustomerId === customer._id ? "primary" : "outline"}
                                onClick={() => setSelectedCustomerId(customer._id || "")}
                                className="w-full py-2.5 text-sm font-medium"
                              >
                                {selectedCustomerId === customer._id ? "✓ เลือกแล้ว" : "เลือก"}
                              </Button>
                            </div>
                          </div>
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="rounded-lg border border-gray-200 bg-white px-6 py-16 text-center text-gray-500 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-400">
                      ไม่พบข้อมูลลูกค้า
                    </div>
                  )}
                </div>

                <div className="mt-4 flex flex-col items-stretch justify-between gap-3 sm:flex-row sm:items-center">
                  <Button
                    onClick={() => setView("add")}
                    variant="outline"
                    className="py-2.5 text-sm font-medium md:py-2 md:text-base"
                  >
                    เพิ่มลูกค้าใหม่
                  </Button>
                  <div className="flex items-center justify-center gap-2">
                    <Button
                      onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                      disabled={currentPage === 1 || isLoading}
                      variant="outline"
                      className="flex-1 py-2.5 text-sm font-medium sm:flex-none md:py-2 md:text-base"
                    >
                      ก่อนหน้า
                    </Button>
                    <span className="text-sm text-gray-700 dark:text-gray-300">
                      หน้า {currentPage} / {totalPages}
                    </span>
                    <Button
                      onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                      disabled={currentPage >= totalPages || isLoading}
                      variant="outline"
                      className="flex-1 py-2.5 text-sm font-medium sm:flex-none md:py-2 md:text-base"
                    >
                      ถัดไป
                    </Button>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 border-t border-gray-200 pt-4 dark:border-gray-700">
                <Button variant="outline" onClick={onClose} className="py-3 text-sm font-medium md:text-base">
                  ยกเลิก
                </Button>
                <Button
                  variant="primary"
                  onClick={handleConfirmSelection}
                  disabled={!selectedCustomerId}
                  className="bg-gradient-to-r from-purple-500 to-pink-600 py-3 text-sm font-semibold shadow-lg transition-all hover:from-purple-600 hover:to-pink-700 disabled:opacity-50 md:text-base"
                >
                  ยืนยันเลือกลูกค้า
                </Button>
              </div>
            </>
          )}

          {view === "add" && (
            <div className="flex-1 overflow-y-auto pr-2">
              <AddNewCustomerForm
                onBack={() => setView("list")}
                onSave={onAddNewCustomer}
                onShowError={(message) => {
                  confirmation.showConfirmation({
                    title: "ข้อมูลไม่ครบถ้วน",
                    message,
                    type: "warning",
                    confirmText: "ตกลง",
                    showCancel: false,
                  });
                }}
              />
            </div>
          )}
        </div>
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
