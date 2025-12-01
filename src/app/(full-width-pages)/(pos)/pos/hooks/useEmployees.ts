import { useQuery } from "@tanstack/react-query";
import axios from "axios";
import { StaffMember } from "../types/Pos";

const ADMIN_API_URL = process.env.NEXT_PUBLIC_ADMIN_URL;

interface AdminData {
  _id: string;
  fullName: string;
  username: string;
  status: string;
  roles: string[];
  createdAt: string;
  updatedAt: string;
  staffid?: string;
  profile_image?: string;
}

interface AdminResponse {
  message: string;
  count: number;
  data: AdminData[];
}

export const useEmployees = () => {
  return useQuery({
    queryKey: ["employees"],
    queryFn: async (): Promise<StaffMember[]> => {

      if (!ADMIN_API_URL) {
        throw new Error("Admin API URL is not defined");
      }

      const response = await axios.get<AdminResponse>(ADMIN_API_URL);
      
      if (!response.data || !response.data.data) {
        throw new Error("Invalid response format");
      }

      // Map API response to StaffMember type
      return response.data.data.map((admin) => ({
        adminId: admin._id,
        username: admin.username,
        fullName: admin.fullName,
        staffId: admin.staffid || "", // Handle missing staffid gracefully, though it's required
        roles: admin.roles,
        profile_image: admin.profile_image || "",
      }));
    },
    staleTime: 1000 * 60 * 5, // Cache for 5 minutes
    retry: 2,
  });
};
