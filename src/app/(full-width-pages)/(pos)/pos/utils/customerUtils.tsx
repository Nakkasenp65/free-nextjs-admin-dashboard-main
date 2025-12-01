import React from "react";
import { FaUser, FaMedal, FaGem, FaCrown } from "react-icons/fa";
import { CustomerLevelType } from "../types/Pos";

export const levelDetails: Record<CustomerLevelType, { icon: React.ReactNode; color: string }> = {
  Bronze: { icon: <FaUser />, color: "from-gray-400 to-gray-600" },
  Silver: { icon: <FaMedal />, color: "from-gray-300 to-slate-500" },
  Gold: { icon: <FaMedal className="text-yellow-100" />, color: "from-yellow-400 to-amber-600" },
  Platinum: { icon: <FaGem />, color: "from-cyan-400 to-blue-600" },
  Diamond: { icon: <FaCrown />, color: "from-pink-400 to-rose-600" },
};
