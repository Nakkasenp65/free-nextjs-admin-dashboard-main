import React, { useState, useEffect } from "react";
import Image from "next/image";
import { Customer } from "../types/Pos";
import { levelDetails } from "../utils/customerUtils";

interface CustomerAvatarProps {
  customer: Customer;
  sizeClass?: string;
  textSizeClass?: string;
}

const CustomerAvatar: React.FC<CustomerAvatarProps> = ({
  customer,
  sizeClass = "h-10 w-10",
  textSizeClass = "text-xl",
}) => {
  const [imgSrc, setImgSrc] = useState(customer.profile_picture);

  useEffect(() => {
    setImgSrc(customer.profile_picture);
  }, [customer.profile_picture]);

  const tierDetails = levelDetails[customer.tier] || levelDetails.Bronze;

  if (imgSrc) {
    return (
      <div className={`relative ${sizeClass} shrink-0 overflow-hidden rounded-full shadow-md`}>
        <Image
          src={imgSrc}
          alt={customer.name}
          fill
          className="object-cover"
          onError={() => setImgSrc(undefined)}
        />
      </div>
    );
  }

  return (
    <div
      className={`flex ${sizeClass} shrink-0 items-center justify-center rounded-full bg-gradient-to-br ${textSizeClass} shadow-md text-white ${tierDetails.color}`}
    >
      {tierDetails.icon}
    </div>
  );
};

export default CustomerAvatar;
