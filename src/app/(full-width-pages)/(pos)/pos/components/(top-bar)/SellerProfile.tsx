"use client";
import React, { useState, useRef, useEffect } from "react";
import { StaffMember } from "../../types/Pos";
import { FaUser, FaCheck } from "react-icons/fa";
import Image from "next/image";

interface SellerProfileProps {
  currentSeller: StaffMember;
  allStaff: StaffMember[];
  onSellerChange: (seller: StaffMember) => void;
}

export default function SellerProfile({ currentSeller, allStaff, onSellerChange }: SellerProfileProps) {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const [imageError, setImageError] = useState<Record<string, boolean>>({});

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isOpen]);

  const handleStaffSelect = (staff: StaffMember) => {
    if (staff.adminId === currentSeller.adminId) {
      setIsOpen(false);
      return;
    }
    onSellerChange(staff);
    setIsOpen(false);
  };

  const handleImageError = (id: string) => {
    setImageError((prev) => ({ ...prev, [id]: true }));
  };

  return (
    <div className="relative" ref={dropdownRef}>
      {/* Profile Button */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-2 rounded-lg bg-gray-800 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-gray-700"
      >
        <div className="relative flex h-8 w-8 items-center justify-center overflow-hidden rounded-full bg-blue-500">
          {currentSeller.profile_image && !imageError[currentSeller.adminId] ? (
            <Image
              src={currentSeller.profile_image}
              alt={currentSeller.fullName}
              fill
              className="object-cover"
              onError={() => handleImageError(currentSeller.adminId)}
            />
          ) : (
            <FaUser className="text-sm" />
          )}
        </div>
        <div className="text-left">
          <div className="text-xs text-gray-400">ผู้ขาย</div>
          <div className="font-semibold">{currentSeller.fullName}</div>
        </div>
      </button>

      {/* Dropdown */}
      {isOpen && (
        <div className="absolute top-full right-0 z-50 mt-2 w-80 rounded-lg border border-gray-700 bg-gray-800 shadow-xl">
          <div className="p-2">
            <div className="mb-2 px-3 py-2 text-sm font-semibold text-gray-400">เลือกผู้ขาย</div>
            <div className="space-y-1">
              {allStaff.map((staff) => (
                <button
                  key={staff.adminId}
                  onClick={() => handleStaffSelect(staff)}
                  className={`flex w-full items-center gap-3 rounded-md px-3 py-2 text-left transition-colors ${
                    staff.adminId === currentSeller.adminId
                      ? "bg-blue-500/20 text-blue-400"
                      : "text-gray-300 hover:bg-gray-700"
                  }`}
                >
                  <div
                    className={`relative flex h-10 w-10 items-center justify-center overflow-hidden rounded-full ${
                      staff.adminId === currentSeller.adminId ? "bg-blue-500" : "bg-gray-700"
                    }`}
                  >
                    {staff.profile_image && !imageError[staff.adminId] ? (
                      <Image
                        src={staff.profile_image}
                        alt={staff.fullName}
                        fill
                        className="object-cover"
                        onError={() => handleImageError(staff.adminId)}
                      />
                    ) : (
                      <FaUser className="text-sm" />
                    )}
                  </div>
                  <div className="flex-1">
                    <div className="font-medium">{staff.fullName}</div>
                    <div className="text-xs text-gray-500">รหัส: {staff.staffId || staff.adminId}</div>
                  </div>
                  {staff.adminId === currentSeller.adminId && <FaCheck className="text-blue-400" />}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
