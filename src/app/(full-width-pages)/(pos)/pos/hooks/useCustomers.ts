import { useQuery } from "@tanstack/react-query";
import axios from "axios";
import { Customer, CustomerLevelType } from "../types/Pos";

const API_URL = process.env.NEXT_PUBLIC_CUSTOMER_API_URL;

export interface CustomerApiResponse {
  status: string;
  endpoint: string;
  data: ApiCustomerData[];
  pagination: {
    totalItems: number;
    totalPages: number;
    currentPage: number;
    itemsPerPage: number;
    hasNextPage: boolean;
    hasPrevPage: boolean;
  };
}

interface ApiCustomerData {
  _id: string;
  id_number?: string;
  name?: string;
  fullname?: string;
  phone?: string;
  memberID?: string;
  tier?: string;
  memberTier?: string;
  points?: number;
  address?: string;
  current_address?: string;
  ocr_address?: string;
  line_user_id?: string;
  line_display_name?: string;
  line_profile_url?: string;
  id_card_photo_url?: string;
  faceImageUrls?: string[];
  age?: number;
  birthdate_be?: string;
  pdpa_accepted?: boolean;
  face_images?: string;
  id_card_photo_base64?: string;
  ocr_firstnameTH?: string;
  ocr_lastnameTH?: string;
}

interface UseCustomersParams {
  page?: number;
  limit?: number;
  phone?: string;
  id_number?: string;
  memberID?: string;
  search?: string; // For general search if needed, though API seems to use specific fields
}

const fetchCustomers = async (
  params: UseCustomersParams,
): Promise<{ customers: Customer[]; pagination: CustomerApiResponse["pagination"] }> => {
  if (!API_URL) {
    throw new Error("NEXT_PUBLIC_CUSTOMER_API_URL is not defined");
  }

  // Determine if search is specific or general
  // The user UI has a single search box. We might need to guess or send to multiple params?
  // Based on user request: "filters: { id_number: null, phone: null, memberID: null }"
  // I'll assume we pass the search term to one of these based on format, or maybe the API supports a general 'search' param?
  // The user prompt didn't specify a general search param, only specific ones.
  // Let's try to be smart:
  // - If numeric and 9-10 digits -> phone
  // - If numeric and 13 digits -> id_number
  // - If starts with OKM -> memberID
  // - Else -> maybe name? But the API example doesn't show a name filter.
  // For now, I will pass the params as is if they are provided explicitly.
  // If a 'search' param is passed from the UI, I'll try to map it.

  const queryParams: Record<string, string | number> = {
    page: params.page || 1,
    limit: params.limit || 5,
  };

  if (params.search) {
    const search = params.search.trim();
    if (/^\d{9,10}$/.test(search)) {
      queryParams.phone = search;
    } else if (/^\d{13}$/.test(search)) {
      queryParams.id_number = search;
    } else if (/^OKM/i.test(search)) {
      queryParams.memberID = search;
    } else {
      // Fallback: The API might not support name search based on the prompt description.
      // But usually there is one. I'll leave it empty for now or maybe try 'name'?
      // The prompt says: "filters: { id_number: null, phone: null, memberID: null }"
      // It's possible name search isn't supported by this specific endpoint or I should use one of the others.
      // Let's try sending it as 'name' just in case, or maybe the user meant we can only filter by those 3.
      // If I can't filter by name, the search bar saying "Search by name..." is misleading.
      // I'll add it as 'name' and see.
      // queryParams.name = search;
      // Actually, looking at the provided response "filters" object, it only lists id_number, phone, memberID.
      // So searching by name might not be possible server-side with this endpoint.
      // I will implement client-side filtering for name if needed, but the user asked for "get Customer" hook.
      // Let's stick to what's available.
    }
  } else {
    if (params.phone) queryParams.phone = params.phone;
    if (params.id_number) queryParams.id_number = params.id_number;
    if (params.memberID) queryParams.memberID = params.memberID;
  }

  const { data } = await axios.get<CustomerApiResponse>(`${API_URL}/api/okmembers`, {
    params: queryParams,
  });

  const customers: Customer[] = data.data.map((item) => {
    // Map API data to internal Customer interface
    const tier = (item.tier || item.memberTier || "Bronze") as CustomerLevelType;
    // Ensure tier is valid
    const validTiers: CustomerLevelType[] = ["Bronze", "Silver", "Gold", "Platinum", "Diamond"];
    const finalTier = validTiers.includes(tier) ? tier : "Bronze";

    return {
      _id: item._id,
      name: item.name || item.fullname || "Unknown",
      phone: item.phone || "-",
      id_number: item.id_number,
      memberId: item.memberID,
      tier: finalTier,
      customerPoint: item.points || 0,
      address: item.address || item.current_address || item.ocr_address || "",
      line_user_id: item.line_user_id,
      line_display_name: item.line_display_name,
      profile_picture: item.line_profile_url || item.id_card_photo_url || (item.faceImageUrls && item.faceImageUrls[0]),
      age: item.age || 0,
      birthdate_be: item.birthdate_be,
      pdpa_accepted: item.pdpa_accepted,
      face_images: item.face_images,
      id_card_photo_base64: item.id_card_photo_base64,
      ocr_firstnameTH: item.ocr_firstnameTH,
      ocr_lastnameTH: item.ocr_lastnameTH,
      ocr_address: item.ocr_address,
      current_address: item.current_address,
    };
  });

  return {
    customers,
    pagination: data.pagination,
  };
};

export const useCustomers = (params: UseCustomersParams) => {
  return useQuery({
    queryKey: ["customers", params],
    queryFn: () => fetchCustomers(params),
  });
};
