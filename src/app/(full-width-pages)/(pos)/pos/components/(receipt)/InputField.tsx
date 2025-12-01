import React from "react";
import clsx from "clsx"; // Import clsx เพื่อจัดการ class แบบมีเงื่อนไข

const InputField = ({
  label,
  value,
  onChange,
  placeholder = "",
  type = "text", // ✅ NEW: รับ type prop, default เป็น "text"
  isTextarea = false,
  disabled = false, // ✅ KEY CHANGE: รับ disabled prop เข้ามา, ค่าเริ่มต้นคือ false
  inputMode,
  maxLength,
  className, // ✅ NEW: รับ className สำหรับ custom styling
}: {
  label: string;
  value: string;
  onChange: (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
  ) => void;
  placeholder?: string;
  type?: string; // ✅ NEW: เพิ่ม type prop (รองรับ text, number, email, etc.)
  isTextarea?: boolean;
  disabled?: boolean; // ✅ KEY CHANGE: เพิ่ม type ของ disabled
  inputMode?: "text" | "none" | "tel" | "url" | "email" | "numeric" | "decimal" | "search";
  maxLength?: number;
  className?: string; // ✅ NEW: เพิ่ม className prop สำหรับ custom styling
}) => {
  // ✅ KEY CHANGE: สร้าง base classes และ disabled classes เพื่อนำไปใช้
  const baseClasses =
    "mt-1 w-full rounded-md border-gray-300 p-2 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 dark:border-gray-600 dark:bg-gray-700";
  const disabledClasses =
    "bg-gray-100 cursor-not-allowed dark:bg-gray-800/50 dark:text-gray-400";

  return (
    <div>
      <label className="block text-sm font-medium text-gray-600 dark:text-gray-400">
        {label}
      </label>
      {isTextarea ? (
        <textarea
          value={value}
          onChange={onChange}
          rows={3}
          disabled={disabled} // ✅ KEY CHANGE: ส่ง disabled prop ไปยัง textarea
          maxLength={maxLength}
          className={clsx(baseClasses, { [disabledClasses]: disabled }, className)} // ✅ NEW: เพิ่ม className prop
        />
      ) : (
        <input
          type={type} // ✅ NEW: ใช้ type prop แทนที่จะใช้ "text" แบบตายตัว
          value={value}
          onChange={onChange}
          placeholder={placeholder}
          disabled={disabled} // ✅ KEY CHANGE: ส่ง disabled prop ไปยัง input
          inputMode={inputMode}
          maxLength={maxLength}
          className={clsx(baseClasses, { [disabledClasses]: disabled }, className)} // ✅ NEW: เพิ่ม className prop
        />
      )}
    </div>
  );
};

export default InputField;
