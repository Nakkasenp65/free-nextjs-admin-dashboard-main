"use client";
import React, { useState, useEffect } from "react";
import { Modal } from "@/components/ui/modal";
import Button from "@/components/ui/button/Button";
import { Customer, StructuredAddress } from "../../types/Pos";
import PosAddressForm from "./PosAddressForm";
import { FaUser, FaMapMarkerAlt } from "react-icons/fa";
import InputField from "../(receipt)/InputField";

interface QuickCustomerModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentCustomer: Customer | null;
  onSave: (customer: Customer) => void;
  onSelectMember: () => void;
}

export default function QuickCustomerModal({
  isOpen,
  onClose,
  currentCustomer,
  onSave,
  onSelectMember,
}: QuickCustomerModalProps) {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [structuredAddress, setStructuredAddress] = useState<StructuredAddress>({
    addressDetails: "",
    subdistrict: "",
    district: "",
    province: "",
    postcode: "",
  });

  useEffect(() => {
    if (isOpen) {
      if (currentCustomer) {
        setName(currentCustomer.name);
        setPhone(currentCustomer.phone);

        if (currentCustomer.customerAddress && typeof currentCustomer.customerAddress !== "string") {
          setStructuredAddress(currentCustomer.customerAddress);
        } else if (currentCustomer.address && typeof currentCustomer.address !== "string") {
          setStructuredAddress(currentCustomer.address);
        } else {
          // Fallback if only string address is available
          setStructuredAddress((prev) => ({
            ...prev,
            addressDetails: (currentCustomer.address as string) || "",
            subdistrict: "",
            district: "",
            province: "",
            postcode: "",
          }));
        }
      } else {
        setName("");
        setPhone("");
        setStructuredAddress({
          addressDetails: "",
          subdistrict: "",
          district: "",
          province: "",
          postcode: "",
        });
      }
    }
  }, [isOpen, currentCustomer]);

  const handleAddressChange = (field: keyof StructuredAddress, value: string) => {
    setStructuredAddress((prev) => ({
      ...prev,
      [field]: value,
    }));
  };

  const handleSave = () => {
    const { addressDetails, subdistrict, district, province, postcode } = structuredAddress;
    const formattedAddress = [
      addressDetails,
      subdistrict && `ต./แขวง ${subdistrict}`,
      district && `อ./เขต ${district}`,
      province && `จ.${province}`,
      postcode,
    ]
      .filter(Boolean)
      .join(" ");

    const updatedCustomer: Customer = {
      ...(currentCustomer || {
        _id: `TEMP_${Date.now()}`,
        tier: "Bronze",
        id_number: "",
        age: 0,
      }),
      name: name.trim(),
      phone: phone.trim(),
      address: formattedAddress.trim(), // Keep address as string for display/backward compatibility
      customerAddress: structuredAddress, // Store structured address
      isMember: currentCustomer?.isMember || false, // Preserve member status if editing existing
    };

    onSave(updatedCustomer);
    onClose();
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} showCloseButton={false} className="max-w-2xl">
      <div className="space-y-6 p-4">
        <div className="flex items-center justify-between border-b border-gray-200 pb-4 dark:border-gray-700">
          <h3 className="text-xl font-bold text-gray-900 dark:text-white">แก้ไขข้อมูลลูกค้า (สำหรับใบเสร็จนี้)</h3>
          <Button variant="outline" onClick={onSelectMember} className="text-sm">
            <FaUser className="mr-2" />
            เลือกสมาชิกจากระบบ
          </Button>
        </div>

        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <InputField
              label="ชื่อลูกค้า"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="ระบุชื่อลูกค้า"
            />
            <InputField
              label="เบอร์โทรศัพท์"
              value={phone}
              onChange={(e) => {
                const value = e.target.value.replace(/[^0-9]/g, "");
                setPhone(value);
              }}
              inputMode="numeric"
              maxLength={10}
              placeholder="ระบุเบอร์โทรศัพท์"
            />
          </div>

          <div className="rounded-lg border border-gray-200 p-4 dark:border-gray-700">
            <h5 className="mb-3 flex items-center gap-2 font-semibold text-gray-700 dark:text-gray-300">
              <FaMapMarkerAlt />
              ที่อยู่
            </h5>
            <PosAddressForm addressData={structuredAddress} onAddressChange={handleAddressChange} />
          </div>
        </div>

        <div className="flex justify-end gap-3 pt-4">
          <Button variant="outline" onClick={onClose}>
            ยกเลิก
          </Button>
          <Button variant="primary" onClick={handleSave}>
            บันทึก
          </Button>
        </div>
      </div>
    </Modal>
  );
}
