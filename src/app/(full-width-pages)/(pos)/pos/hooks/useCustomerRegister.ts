import { useMutation } from "@tanstack/react-query";
import axios from "axios";
import { Customer } from "../types/Pos";

const REGISTER_API_URL = process.env.NEXT_PUBLIC_REGISTER_API_URL;

interface RegisterCustomerPayload {
  customer: Customer;
  imageFile?: File | null;
}

const dataURLtoFile = (dataurl: string, filename: string): File => {
  const arr = dataurl.split(',');
  const mime = arr[0].match(/:(.*?);/)?.[1];
  const bstr = atob(arr[1]);
  let n = bstr.length;
  const u8arr = new Uint8Array(n);
  while (n--) {
    u8arr[n] = bstr.charCodeAt(n);
  }
  return new File([u8arr], filename, { type: mime });
};

const registerCustomer = async ({ customer, imageFile }: RegisterCustomerPayload) => {

  if (!REGISTER_API_URL) {
    throw new Error("REGISTER_API_URL is not defined");
  }

  const formData = new FormData();

  formData.append("name", customer.name);
  formData.append("phone", customer.phone);
  if (customer.id_number) formData.append("id_number", customer.id_number);
  if (customer.address) formData.append("address", typeof customer.address === 'string' ? customer.address : JSON.stringify(customer.address));
  if (customer.age) formData.append("age", customer.age.toString());
  formData.append("tier", "bronze"); // Default tier
  if (customer.customerPoint) formData.append("customerPoint", customer.customerPoint.toString());
  if (customer.notes) formData.append("notes", customer.notes);
  if (customer.line_user_id) formData.append("line_user_id", customer.line_user_id);
  if (customer.line_display_name) formData.append("line_display_name", customer.line_display_name);

  if (imageFile) {
    formData.append("profile_picture", imageFile);
  } else if (customer.profile_picture && customer.profile_picture.startsWith("data:image")) {
    // If profile_picture is base64 but not passed as File
    const file = dataURLtoFile(customer.profile_picture, "profile.jpg");
    formData.append("profile_picture", file);
  }

  const response = await axios.post(REGISTER_API_URL, formData, {
    headers: {
      "Content-Type": "multipart/form-data",
    },
  });

  return response.data;
};

export const useCustomerRegister = () => {
  return useMutation({
    mutationFn: registerCustomer,
  });
};
