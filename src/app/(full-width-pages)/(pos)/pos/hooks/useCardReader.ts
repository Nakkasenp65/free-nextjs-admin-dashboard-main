import { useState, useEffect } from "react";
import { io, Socket } from "socket.io-client";

const CARD_READER_URL = "http://localhost:9898";

export interface CardReaderData {
  cid: string;
  name: string;
  name_en: string;
  dob: string;
  gender: string;
  issuer: string;
  issueDate: string;
  expireDate: string;
  address: {
    house_no: string;
    moo: string;
    trok: string;
    soi: string;
    road: string;
    subdistrict: string;
    district: string;
    province: string;
  };
  base64_img: string;
  // New fields from updated requirement
  birthdate_be?: string; // e.g. "20/10/2540"
  face_images?: string;
  id_card_photo_base64?: string;
  ocr_firstnameTH?: string;
  ocr_lastnameTH?: string;
  ocr_address?: string;
}

export const useCardReader = (enabled: boolean = true) => {
  const [data, setData] = useState<CardReaderData | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!enabled) {
      return;
    }

    let socket: Socket | null = null;

    try {
      socket = io(CARD_READER_URL, {
        reconnectionAttempts: 2,
        timeout: 2000,
      });

      socket.on("connect", () => {
        console.log("Connected to Card Reader Socket");
        setIsConnected(true);
        setError(null);
      });

      socket.on("connect_error", (err) => {
        console.warn("Card Reader Socket Connection Error:", err);
        setIsConnected(false);
        setError("ไม่พบอุปกรณ์อ่านบัตรประชาชน (localhost:9898)");
      });

      socket.on("card-read", (readData: CardReaderData) => {
        console.log("Card Data Received:", readData);
        setData(readData);
        setError(null);
      });

      socket.on("disconnect", () => {
        setIsConnected(false);
      });

    } catch (err) {
      console.error("Socket initialization error:", err);
      setError("เกิดข้อผิดพลาดในการเชื่อมต่ออุปกรณ์");
    }

    return () => {
      if (socket) {
        socket.disconnect();
      }
    };
  }, [enabled]);

  return { data, isConnected, error };
};
