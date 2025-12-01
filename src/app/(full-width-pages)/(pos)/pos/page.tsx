"use client";
import React, { useState, useMemo, useCallback, useEffect } from "react";
import ProductCategory from "./components/(product-catalog)/ProductCategory";
import SellingAction from "./components/(cart-action)/SellingAction";
import SidebarMenu from "./components/(sidebar)/SidebarMenu";
import FooterComponent from "./components/(footer)/FooterComponent";
import POSLockScreen from "./components/(modal)/POSLockScreenModal";
import CustomerModal from "./components/(modal)/CustomerModal";
import PaymentModal from "./components/(modal)/(payment)/PaymentModal";
import CompanyPaymentModal from "./components/(modal)/(payment)/CompanyPaymentModal"; // Import Company Modal
import { Payment, PaymentMethod } from "./components/(modal)/(payment)/types";
import CashDrawerModal, { CashDrawerActivity } from "./components/(modal)/CashDrawerModal";
import SummaryModal from "./components/(modal)/SummaryModal";
import DiscountModal from "./components/(modal)/DiscountModal";
import ConfirmationModal from "./components/(modal)/ConfirmationModal";
import PosHistoryModal from "./components/(modal)/PosHistoryModal";
import { useConfirmation } from "./hooks/useConfirmation";
import { Customer, Product, StaffMember, Discount, PosHistoryItem } from "./types/Pos";
import { VatCalculationMode } from "./types/Receipt";
import { useProducts } from "./hooks/useProduct";
import { useCart, CheckoutPayload } from "./hooks/useCart";
import TopBarComponent from "./components/(top-bar)/TopBarComponent";
import { usePayment, PaymentMethodType } from "./hooks/usePayment";
import { useConfirmPayment, ConfirmPaymentPayload, ConfirmPaymentResponse } from "./hooks/useConfirmPayment";
import CriticalErrorOverlay from "./components/CriticalErrorOverlay";
import SuccessScreen from "./components/(modal)/(payment)/SuccessScreen";
import { useEmployees } from "./hooks/useEmployees";
import { Modal } from "@/components/ui/modal";

// MARK: - MOCK & Interfaces
export interface CashDrawerTransaction extends CashDrawerActivity {
  id: string;
  timestamp: Date;
}

export interface SubItem {
  uniqueId: string;
  productId: number;
  name: string;
  unitPrice: number;
  imei?: string;
  productData: Product;
  expiredAt?: string;
}

export interface GroupedProduct {
  productId: number;
  name: string;
  items: SubItem[];
}

export interface SelectedItem {
  id: number | string;
  name: string;
  quantity: number;
  price: number;
  originalPrice: number;
}

interface PaymentTransactionDetails {
  transactionId?: string;
  refNo?: string;
  status?: string;
  [key: string]: unknown;
}

export type PosMode = "retail" | "company" | "record-income";
type PosOperationMode = "sell" | "consignment" | "repair";

// Removed MOCK_STAFF in favor of useEmployees hook

const MOCK_CUSTOMERS: Customer[] = [
  {
    _id: "1",
    name: "สมชาย ใจดี",
    tier: "Diamond",
    phone: "081-234-5678",
    memberId: "OKM001",
    age: 45,
    id_number: "1234567890123",
    address: "123 ถนนสีวลี ซอยพัฒนา แขวงเพชรบุรี เขตราชเทวี กรุงเทพฯ 10400",
    customerPoint: 12500,
  },
  {
    _id: "2",
    name: "สมหญิง มีสุข",
    tier: "Platinum",
    phone: "082-345-6789",
    memberId: "OKM002",
    age: 32,
    id_number: "2345678901234",
    address: "456 ถนนเพชรบุรี แขวงมักกะสัน เขตราชเทวี กรุงเทพฯ 10400",
    customerPoint: 8200,
  },
];

const productQueryOptions = { limit: 100 };

export default function Page() {
  // Section: Data Fetching & Mutations
  // NOTE: This query with limit 100 was causing duplicate requests alongside ProductCategory's query.
  // It seems intended for stock calculation (availableStock) and mapping cart items (selectedProducts).
  // However, fetching a random 100 items is not a robust way to get "all" products for mapping if the catalog grows.
  // For now, we will keep it but acknowledge it's a known duplicate source.
  // Ideally, we should fetch specific products by ID for the cart, or rely on the cart API to return full product details.
  const { data: productsData } = useProducts(productQueryOptions);

  // Section: Memoized Data Transformation
  const allProducts = useMemo(() => productsData?.products || [], [productsData]);
  const productsMap = useMemo(() => {
    const map = new Map<number, Product>();
    allProducts.forEach((product) => {
      map.set(product.id, product);
    });
    return map;
  }, [allProducts]);

  // Section: POS State Management
  const [customers, setCustomers] = useState<Customer[]>(MOCK_CUSTOMERS);
  const [currentCustomer, setCurrentCustomer] = useState<Customer | null>(null);
  const [appliedDiscounts, setAppliedDiscounts] = useState<Discount[]>([]);
  const [, setCashDrawerTransactions] = useState<CashDrawerTransaction[]>([]);

  // MARK: - Employee Data
  const {
    data: employees,
    isError: isEmployeesError,
    error: employeesError,
    refetch: refetchEmployees,
  } = useEmployees();

  const SAFE_DEFAULT_ISSUER: StaffMember = {
    adminId: "",
    username: "",
    fullName: "Loading...",
    staffId: "",
    roles: [],
    profile_image: "",
  };

  const [currentIssuer, setCurrentIssuer] = useState<StaffMember>(SAFE_DEFAULT_ISSUER);
  const [activePosOperationMode, setActivePosOperationMode] = useState<PosOperationMode>("sell");

  // Update currentIssuer when employees data is loaded
  useEffect(() => {
    if (employees && employees.length > 0) {
      const savedSellerId = localStorage.getItem("POS_LAST_SELLER_ID");

      // If current issuer is the default one (empty ID)
      if (!currentIssuer.adminId) {
        // Try to restore from localStorage first
        if (savedSellerId) {
          const savedSeller = employees.find((e) => e.adminId === savedSellerId);
          if (savedSeller) {
            setCurrentIssuer(savedSeller);
            return;
          }
        }
        // Fallback to first employee
        setCurrentIssuer(employees[0]);
      } else {
        // If we already have an issuer, try to find the updated version of them
        const updatedIssuer = employees.find((e) => e.adminId === currentIssuer.adminId);
        if (updatedIssuer) {
          setCurrentIssuer(updatedIssuer);
        }
      }
    }
  }, [employees, currentIssuer.adminId]);

  const handleSetCurrentIssuer = (staff: StaffMember) => {
    setCurrentIssuer(staff);
    localStorage.setItem("POS_LAST_SELLER_ID", staff.adminId);
  };

  // MARK: - Hooks (Payment & Cart)
  const {
    paymentSession,
    isLoadingSession: isSessionLoading,
    isSessionError,
    sessionError,
    refetchSession,
    addPaymentAsync,
    isAddingPayment,
  } = usePayment(currentIssuer.staffId);

  const {
    cartItems,
    addToCart,
    removeFromCart,
    isLoading: isCartLoading,
    isError: isCartError,
    error: cartError,
    refetchCart,
    isAdding,
    addingProductId,
    isRemoving,
    renewCartItem,
    isRenewing,
    isUpdating,
    addToCartByBarcode,
    isAddingByBarcode,
    checkout,
    cancelCheckout,
    isCheckingOut,
    isCancelingCheckout,
  } = useCart(currentIssuer.staffId);

  const [priceOverrides, setPriceOverrides] = useState<Map<string, number>>(new Map());

  // MARK: - Selected Products Mapping
  const selectedProducts = useMemo(() => {
    const map = new Map<number, GroupedProduct>();
    cartItems.forEach((item) => {
      const product = allProducts.find((p) => p._id === item.data.productId || p._id === item.data._id);
      let productId = product?.id ?? 0;
      if (productId === 0) {
        if (item.data.id) productId = item.data.id;
      }
      if (!map.has(productId)) {
        const productInMap = productsMap.get(productId);
        const fallbackName =
          productInMap?.name ||
          item.data.name ||
          `${item.data.category?.name || ""} ${item.data.details || ""}`.trim() ||
          "Unknown Product";

        map.set(productId, {
          productId: productId,
          name: fallbackName,
          items: [],
        });
      }
      const group = map.get(productId)!;
      const overriddenPrice = priceOverrides.get(item.unique_id) ?? item.data.soldPrice;
      group.items.push({
        uniqueId: item.unique_id,
        productId: productId,
        name: item.data.name || group.name,
        unitPrice: overriddenPrice,
        imei: item.data.barcode,
        productData: item.data,
        expiredAt: item.expiredAt,
      });
    });
    return map;
  }, [cartItems, allProducts, productsMap, priceOverrides]);

  // Section: Payment and Tax State
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("cash");
  const [vatMode, setVatModeState] = useState<VatCalculationMode>("off");
  const [vatRate, setVatRateState] = useState<number>(7);
  const [withholdingTaxPercent, setWithholdingTaxPercentState] = useState<number>(0);
  const [withholdingTaxVatMode, setWithholdingTaxVatModeState] = useState<"pre-vat" | "post-vat">("pre-vat");
  const [isTaxInvoice, setIsTaxInvoice] = useState<boolean>(false);

  // Section: Modal and UI State
  const [isSummaryModalOpen, setIsSummaryModalOpen] = useState(false);
  const [isCustomerModalOpen, setIsCustomerModalOpen] = useState(false);
  const [isDiscountModalOpen, setIsDiscountModalOpen] = useState(false);
  const [isCashDrawerModalOpen, setIsCashDrawerModalOpen] = useState(false);
  const [isHistoryModalOpen, setIsHistoryModalOpen] = useState(false);
  const [isSelectingMemberForPayment, setIsSelectingMemberForPayment] = useState(false);

  // Separate Modal States
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [isCompanyPaymentModalOpen, setIsCompanyPaymentModalOpen] = useState(false);

  const [restoredPayments, setRestoredPayments] = useState<Payment[]>([]);
  const [isLockedScreen, setIsLockedScreen] = useState(true);
  const [paymentSuccessData, setPaymentSuccessData] = useState<ConfirmPaymentResponse | null>(null);
  const [lastChange, setLastChange] = useState<number>(0);
  const [isProcessingPayment, setIsProcessingPayment] = useState(false);
  const confirmation = useConfirmation();
  const POS_PIN = "1234";

  // MARK: - Stock Logic
  const availableStock = useMemo(() => {
    const stockMap = new Map<number, number>();
    allProducts.forEach((p) => stockMap.set(p.id, p.quantity));
    for (const group of selectedProducts.values()) {
      const currentServerStock = stockMap.get(group.productId) || 0;
      stockMap.set(group.productId, currentServerStock - group.items.length);
    }
    return stockMap;
  }, [allProducts, selectedProducts]);

  // MARK: - Session Restoration & Sync
  useEffect(() => {
    if (isLockedScreen || isSessionLoading || !productsData) return;

    if (paymentSession && paymentSession.transactions && paymentSession.transactions.length > 0) {
      console.log("[POS Session] Active session found, mapping payments:", paymentSession);
      const mappedPayments: Payment[] = paymentSession.transactions.map((t) => {
        let methodKey = t.method.toLowerCase();
        // Map Thai methods to English keys
        if (methodKey === "เงินสด") methodKey = "cash";
        else if (methodKey === "โอนเงิน" || methodKey === "ธนาคาร") methodKey = "transfer";
        else if (methodKey === "บัตรเครดิต" || methodKey === "บัตร") methodKey = "card";
        else if (methodKey === "พร้อมเพย์") methodKey = "promptpay";

        return {
          method: methodKey as PaymentMethod,
          amount: t.amount,
          note: "บันทึกแล้ว",
          details: {
            transactionId: t._id,
            status: t.status,
          },
        };
      });
      setRestoredPayments(mappedPayments);

      // Auto-open Retail Payment Modal if session exists and no modal is open
      if (!isPaymentModalOpen && !isCompanyPaymentModalOpen && mappedPayments.length > 0) {
        console.log("[POS Session] Auto-opening Payment Modal due to existing session");
        setIsPaymentModalOpen(true);
      }
    } else {
      setRestoredPayments([]);
    }
  }, [isLockedScreen, isSessionLoading, productsData, paymentSession, isPaymentModalOpen, isCompanyPaymentModalOpen]);

  // MARK: - Callbacks & Handlers
  const setVatMode = useCallback((mode: VatCalculationMode) => setVatModeState(mode), []);
  const setVatRate = useCallback((rate: number) => setVatRateState(rate), []);
  const setWithholdingTaxPercent = useCallback((percent: number) => setWithholdingTaxPercentState(percent), []);
  const setWithholdingTaxVatMode = useCallback(
    (mode: "pre-vat" | "post-vat") => setWithholdingTaxVatModeState(mode),
    [],
  );

  const handleUnlockScreen = (pin: string) => {
    if (pin === POS_PIN) {
      setIsLockedScreen(false);
      const hasPendingItems = cartItems.some((item) => item.status === "pending");
      if (hasPendingItems || (paymentSession?.transactions?.length ?? 0) > 0) {
        setIsPaymentModalOpen(true);
      }
    }
  };

  const addProductToCart = useCallback(
    (productToAdd: Product) => {
      if (productToAdd._id) {
        addToCart(
          { productId: productToAdd._id, employeeId: currentIssuer.staffId },
          {
            onError: (error: unknown) => {
              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              const status = (error as any).response?.status;
              let title = "เกิดข้อผิดพลาด";
              let message = "ไม่สามารถเพิ่มสินค้าลงตะกร้าได้";
              if (status === 409) {
                title = "สินค้าหมด";
                message = "สินค้าหมด (Out of stock)";
              } else if (status === 404) {
                title = "ไม่พบสินค้า";
                message = "ไม่พบข้อมูลสินค้า (Product not found)";
              }
              confirmation.showConfirmation({
                title,
                message,
                type: "error",
                confirmText: "ตกลง",
                showCancel: false,
              });
            },
            onSuccess: () => {},
          },
        );
      }
    },
    [addToCart, confirmation, currentIssuer.staffId],
  );

  const handleRemoveFromCart = useCallback(
    (uniqueId: string) => {
      removeFromCart(uniqueId, {
        onSuccess: () => {
          setPriceOverrides((prev) => {
            const newMap = new Map(prev);
            newMap.delete(uniqueId);
            return newMap;
          });
        },
        onError: () => {
          confirmation.showConfirmation({
            title: "เกิดข้อผิดพลาด",
            message: "ไม่สามารถลบสินค้าออกจากตะกร้าได้",
            type: "error",
            confirmText: "ตกลง",
            showCancel: false,
          });
        },
      });
    },
    [removeFromCart, confirmation],
  );

  const handleRenewItem = useCallback(
    (uniqueId: string, productId: string) => {
      renewCartItem(uniqueId, productId).catch((err) => console.error(err));
    },
    [renewCartItem],
  );

  const handleUpdateItem = useCallback((uniqueId: string, price: number) => {
    setPriceOverrides((prev) => {
      const newMap = new Map(prev);
      newMap.set(uniqueId, price);
      return newMap;
    });
  }, []);

  const handleAddByBarcode = useCallback(
    (barcode: string) => {
      addToCartByBarcode({ barcode, employeeId: currentIssuer.staffId }, {});
    },
    [addToCartByBarcode, currentIssuer.staffId],
  );

  // MARK: - Cash & Payment Actions
  const { mutateAsync: confirmPaymentAsync } = useConfirmPayment();

  const handleCashDrawerActivity = (activity: CashDrawerActivity) => {
    setCashDrawerTransactions((prev) => [
      ...prev,
      {
        ...activity,
        id: `trans_${Date.now()}`,
        timestamp: new Date(),
      },
    ]);
  };

  const handlePaymentSuccess = async (payments: Payment[], change: number) => {
    console.log("ชำระเงินสำเร็จ:", { payments, change });

    try {
      setIsProcessingPayment(true);
      const payload: ConfirmPaymentPayload = {
        sellerId: currentIssuer.staffId,
        paymentDetails: payments.map((p) => ({
          method: p.method.toUpperCase(),
          amount: p.amount,
          refNo: (p.details as { refNo?: string })?.refNo || "",
          timestamp: new Date().toISOString(),
          transactionId: (p.details as { transactionId?: string })?.transactionId,
        })),
        customer: {
          customerName: currentCustomer?.name || "General Customer",
          customerAddress: currentCustomer?.customerAddress || currentCustomer?.address || "",
          customerType: currentCustomer?.customerType || "individual",
          phone: currentCustomer?.phone || "",
        },
        isTaxInvoice: paymentSession?.taxSettings?.isInvoice ?? isTaxInvoice,
        isMember: currentCustomer?.isMember ?? false,
        customerId: currentCustomer?.id_number || "",
      };

      // Add a small delay to prevent concurrency issues
      await new Promise((resolve) => setTimeout(resolve, 300));
      const response = await confirmPaymentAsync(payload);

      // Store success data to show SuccessScreen
      setPaymentSuccessData(response);
      setLastChange(change);

      // Close payment modals but keep data for receipt printing
      setIsPaymentModalOpen(false);
      setIsCompanyPaymentModalOpen(false);
    } catch (error) {
      console.error("Failed to confirm payment", error);
      confirmation.showConfirmation({
        title: "เกิดข้อผิดพลาด",
        message: "ไม่สามารถบันทึกรายการขายได้ กรุณาลองใหม่อีกครั้ง",
        type: "error",
        confirmText: "ตกลง",
        showCancel: false,
      });
    } finally {
      setIsProcessingPayment(false);
    }
  };

  const handleFinishTransaction = () => {
    // Reset all state for new transaction
    setAppliedDiscounts([]);
    setCurrentCustomer(null);
    setRestoredPayments([]);
    setPaymentSuccessData(null);
    setLastChange(0);
    setIsPaymentModalOpen(false);
    setIsCompanyPaymentModalOpen(false);
    setIsTaxInvoice(false);
    setIsWithholdingTax(false);
    setPaymentMethod("cash");
    setVatModeState("included");

    // Clear cart explicitly (if needed) and refresh data
    refetchCart();
    refetchSession();
  };

  const handlePrintReceiptFromSuccess = () => {
    if (!paymentSuccessData) return;

    // Construct history item from success data for printing
    const historyItem: PosHistoryItem = {
      _id: paymentSuccessData.transactionId,
      documentId: paymentSuccessData.documentId,
      sellerId: currentIssuer.staffId,
      customer: {
        customerId: currentCustomer?._id || null,
        customerName: currentCustomer?.name || "General Customer",
        customerType: currentCustomer?.customerType || "individual",
        isMember: !!currentCustomer?._id,
        customerAddress: currentCustomer?.customerAddress || currentCustomer?.address || "",
        phone: currentCustomer?.phone || "",
      },
      isTaxInvoice: paymentSession?.taxSettings?.isInvoice ?? isTaxInvoice,
      product: allCartItemsForSummary.map((item) => ({
        productId: String(item.id),
        name: item.name,
        barcode: "", // Not available in summary items, but needed for type
        barcode_md5: "",
        stockPrice: item.originalPrice,
        soldPrice: item.price,
        discountAmount: 0, // Simplified for printing
      })),
      totalAmount: paymentSuccessData.totalAmount,
      paymentDetails:
        paymentSession?.transactions?.map((p) => ({
          method: p.method,
          amount: p.amount,
          timestamp: p.timestamp,
          refNo: (p as { refNo?: string }).refNo || "",
        })) || [],
      createdAt: new Date().toISOString(),
      discountId: null,
      note: "",
      receivedPoint: 0,
      currentPoint: 0,
      taxDocumentId: null, // Not available in response yet
      vatMode: vatMode,

      // New Fields from PaymentSession Summary
      vatPercent: paymentSession?.taxSettings?.vatPercent ?? vatRate,
      withholdingTaxMode:
        paymentSession?.taxSettings?.withholdingTaxVatMode ?? (isWithholdingTax ? withholdingTaxVatMode : "off"),
      withholdingTaxPercent:
        paymentSession?.taxSettings?.withholdingTaxPercent ?? (isWithholdingTax ? withholdingTaxPercent : 0),
      subtotal: paymentSession?.summary?.subtotal ?? 0,
      discountAmount: paymentSession?.summary?.discount ?? 0,
      priceBeforeVat: paymentSession?.summary?.priceBeforeVat ?? 0,
      vatAmount: paymentSession?.summary?.vatAmount ?? 0,
      whtAmount: paymentSession?.summary?.whtAmount ?? 0,
    };

    setHistoryPrintItem(historyItem);
    setIsSummaryModalOpen(true);
  };

  const handleClosePaymentModal = () => {
    setIsPaymentModalOpen(false);
    setIsCompanyPaymentModalOpen(false);
  };

  const [isWithholdingTax, setIsWithholdingTax] = useState(false); // ADD: Explicit state for WHT

  // Helper for Checkout API Call
  const performCheckout = async () => {
    const apiVatMode = vatMode === "included" ? "included" : vatMode === "excluded" ? "excluded" : "off";

    // Map cart items to checkout payload items
    const checkoutItems = cartItems.map((item) => {
      const overriddenPrice = priceOverrides.get(item.unique_id);
      // Use original price from product data (level_1) or fallback to current soldPrice if not available
      const stockPrice = Number(item.data.prices?.level_1) || item.data.soldPrice;
      // Use overridden price if available, otherwise use original soldPrice
      const soldPrice = overriddenPrice !== undefined ? overriddenPrice : item.data.soldPrice;

      return {
        unique_id: item.unique_id,
        stockPrice: stockPrice,
        soldPrice: soldPrice,
        discountAmount: item.data.discountAmount || 0,
        cost: Number(item.data.prices?.cost || 0),
      };
    });

    const checkoutPayload: CheckoutPayload = {
      isInvoice: isTaxInvoice,
      employeeId: currentIssuer.staffId,
      vatMode: apiVatMode,
      vatPercent: vatRate,
      items: checkoutItems,
    };

    if (isWithholdingTax) {
      checkoutPayload.withholdingTaxVatMode = withholdingTaxVatMode;
      checkoutPayload.withholdingTaxPercent = withholdingTaxPercent;
    } else {
      checkoutPayload.withholdingTaxVatMode = "off";
      checkoutPayload.withholdingTaxPercent = 0;
    }

    await checkout(checkoutPayload);
  };

  const handleOpenRetailPayment = async () => {
    if (selectedProducts.size > 0) {
      try {
        await performCheckout();
        setIsPaymentModalOpen(true);
      } catch (error: unknown) {
        console.error("Checkout validation failed:", error);
        confirmation.showConfirmation({
          title: "ไม่สามารถชำระเงินได้",
          message: "เกิดข้อผิดพลาดในการเปิดเซสชั่นการขาย (Checkout Failed)",
          type: "error",
          confirmText: "ตกลง",
          showCancel: false,
        });
      }
    } else {
      confirmation.showConfirmation({
        title: "ไม่สามารถชำระเงินได้",
        message: "กรุณาเพิ่มสินค้าก่อนชำระเงิน",
        type: "warning",
        confirmText: "ตกลง",
        showCancel: false,
      });
    }
  };

  const handleOpenCompanyPayment = async () => {
    if (selectedProducts.size > 0) {
      try {
        await performCheckout();
        setIsCompanyPaymentModalOpen(true);
      } catch (error: unknown) {
        console.error("Checkout validation failed:", error);
        confirmation.showConfirmation({
          title: "ไม่สามารถชำระเงินได้",
          message: "เกิดข้อผิดพลาดในการเปิดเซสชั่นการขาย (Checkout Failed)",
          type: "error",
          confirmText: "ตกลง",
          showCancel: false,
        });
      }
    } else {
      confirmation.showConfirmation({
        title: "ไม่สามารถชำระเงินได้",
        message: "กรุณาเพิ่มสินค้าก่อนชำระเงิน",
        type: "warning",
        confirmText: "ตกลง",
        showCancel: false,
      });
    }
  };

  const handleSavePaymentMethods = async (paymentsToSave: Payment[]) => {
    try {
      const payload = {
        employeeId: currentIssuer.staffId,
        payments: paymentsToSave.map((p) => ({
          method: p.method.toUpperCase() as PaymentMethodType,
          amount: p.amount,
          tendered: 0,
        })),
      };
      const result = await addPaymentAsync(payload);
      return result;
    } catch (error) {
      console.error("Failed to save payments", error);
      confirmation.showConfirmation({
        title: "บันทึกไม่สำเร็จ",
        message: "ไม่สามารถบันทึกรายการชำระเงินได้",
        type: "error",
        confirmText: "ตกลง",
        showCancel: false,
      });
      throw error;
    }
  };

  const handleCancelPaymentProcess = async () => {
    try {
      await cancelCheckout(currentIssuer.staffId);
      setRestoredPayments([]);
      console.log("Transaction cancelled, session deleted.");
    } catch (err) {
      console.error("Failed to cancel checkout", err);
      confirmation.showConfirmation({
        title: "เกิดข้อผิดพลาด",
        message: "ไม่สามารถยกเลิกรายการได้ กรุณาลองใหม่อีกครั้ง",
        type: "error",
        confirmText: "ตกลง",
        showCancel: false,
      });
      throw err;
    }
  };

  const priceAdjustmentDiscounts = useMemo(() => {
    const adjustments: Discount[] = [];
    for (const group of selectedProducts.values()) {
      const originalProduct = productsMap.get(group.productId);
      if (!originalProduct) continue;
      group.items.forEach((item) => {
        const originalPrice = Number(originalProduct.prices?.level_1) || 0;
        const priceDifference = originalPrice - item.unitPrice;
        if (priceDifference > 0) {
          adjustments.push({
            id: `adj-${item.uniqueId}`,
            name: `ส่วนลด ${item.name}`,
            type: "fixed",
            value: priceDifference,
          });
        }
      });
    }
    return adjustments;
  }, [selectedProducts, productsMap]);

  const allDiscounts = useMemo(
    () => [...appliedDiscounts, ...priceAdjustmentDiscounts],
    [appliedDiscounts, priceAdjustmentDiscounts],
  );

  const { subtotal, total, allCartItemsForSummary } = useMemo(() => {
    const allItems: SubItem[] = Array.from(selectedProducts.values()).flatMap((group) => group.items);
    const sub = allItems.reduce((sum, item) => {
      const originalProduct = productsMap.get(item.productId);
      const originalPrice = Number(originalProduct?.prices?.level_1) || item.unitPrice;
      return sum + originalPrice;
    }, 0);

    let discountAmount = 0;
    allDiscounts.forEach((d) => {
      discountAmount += d.type === "percentage" ? sub * (d.value / 100) : d.value;
    });
    const finalTotal = Math.max(0, sub - discountAmount);

    const summaryItems: SelectedItem[] = Array.from(selectedProducts.values()).map((group) => {
      const originalProduct = productsMap.get(group.productId);
      const originalPrice = Number(originalProduct?.prices?.level_1) || 0;
      return {
        id: group.productId,
        name: group.name,
        quantity: group.items.length,
        price: group.items[0]?.unitPrice ?? originalPrice,
        originalPrice: originalPrice,
      };
    });

    return { subtotal: sub, total: finalTotal, allCartItemsForSummary: summaryItems };
  }, [selectedProducts, allDiscounts, productsMap]);

  const handlePrintShortReceipt = () => setIsSummaryModalOpen(true);
  const handlePrintFullReceipt = () => setIsSummaryModalOpen(true);

  const handleSendEReceipt = () => {
    if (currentCustomer) {
      console.log("Sending E-receipt to", currentCustomer.name);
    } else {
      confirmation.showConfirmation({
        title: "ไม่พบข้อมูล",
        message: "กรุณาเลือกลูกค้า",
        type: "warning",
        confirmText: "ตกลง",
        showCancel: false,
      });
    }
  };

  const handleCustomerSelect = (customer: Customer) => {
    setCurrentCustomer(customer);
    setIsCustomerModalOpen(false);
    // Actually, the requirement says "Select Member" from PaymentModal.
    // If we close PaymentModal to open CustomerModal, we should probably reopen PaymentModal after selection.
    // Let's add a simple check: if the cart is not empty, we could assume... but that's risky.
    // Let's stick to updating the customer state. The user can click "Charge" again.
  };

  const handleAddNewCustomer = (newCustomer: Customer) => {
    setCustomers((prev) => [newCustomer, ...prev]);
    setCurrentCustomer(newCustomer);
    setIsCustomerModalOpen(false);
  };

  const paymentModalTotal = paymentSession?.summary?.grandTotal ?? total;

  const [historyPrintItem, setHistoryPrintItem] = useState<PosHistoryItem | null>(null);

  const handleHistoryPrint = (item: PosHistoryItem) => {
    setHistoryPrintItem(item);
    setIsSummaryModalOpen(true);
  };

  const summaryItems: SelectedItem[] = historyPrintItem
    ? historyPrintItem.product?.map((i) => ({
        id: i.productId,
        name: i.name,
        quantity: 1,
        price: i.soldPrice,
        originalPrice: i.stockPrice,
      })) || []
    : allCartItemsForSummary;

  const summaryCustomer = historyPrintItem
    ? ({
        name: historyPrintItem.customer.customerName,
        customerAddress: historyPrintItem.customer.customerAddress,
        phone: historyPrintItem.customer.phone,
      } as Customer)
    : currentCustomer;

  const summarySubtotal = historyPrintItem ? historyPrintItem.subtotal : subtotal;
  const summaryTotal = historyPrintItem
    ? historyPrintItem.vatMode === "excluded"
      ? historyPrintItem.priceBeforeVat
      : historyPrintItem.totalAmount
    : total;

  const handleHistoryEdit = (item: PosHistoryItem) => {
    console.log("Edit history item:", item);
    confirmation.showConfirmation({
      title: "แก้ไขรายการ",
      message: `ฟังก์ชันแก้ไขรายการ ${item.documentId} ยังไม่เปิดใช้งาน`,
      type: "info",
      confirmText: "ตกลง",
      showCancel: false,
    });
  };

  const handleHistoryDelete = (item: PosHistoryItem) => {
    console.log("Delete history item:", item);
    confirmation.showConfirmation({
      title: "ลบรายการ",
      message: `คุณต้องการลบรายการ ${item.documentId} ใช่หรือไม่?`,
      type: "warning",
      confirmText: "ยืนยันลบ",
      showCancel: true,
      onConfirm: () => {
        console.log("Deleting item...", item._id);
      },
    });
  };

  const handleConfirmPayment = async (payment: Payment, amount: number, tendered?: number) => {
    try {
      const details = payment.details as PaymentTransactionDetails;
      const transactionId = details?.transactionId;
      if (!transactionId) throw new Error("Transaction ID missing for confirmation");
      const payload = {
        employeeId: currentIssuer.staffId,
        payments: [
          {
            _id: transactionId,
            method: payment.method.toUpperCase() as PaymentMethodType,
            amount: amount,
            tendered: tendered ?? amount,
          },
        ],
      };
      const result = await addPaymentAsync(payload);
      return result;
    } catch (error) {
      console.error("Failed to confirm payment", error);
      confirmation.showConfirmation({
        title: "ยืนยันไม่สำเร็จ",
        message: "ไม่สามารถยืนยันการชำระเงินได้",
        type: "error",
        confirmText: "ตกลง",
        showCancel: false,
      });
      throw error;
    }
  };

  return (
    <div id="pos-page-container" className="flex h-screen flex-col bg-gray-900 dark:bg-black">
      {/* Critical Error Overlays */}
      <CriticalErrorOverlay
        error={isEmployeesError ? (employeesError as Error) : null}
        onRetry={refetchEmployees}
        title="ไม่สามารถดึงข้อมูลพนักงานได้"
        message="ระบบไม่สามารถเชื่อมต่อกับฐานข้อมูลพนักงานได้ กรุณาลองใหม่อีกครั้ง"
      />
      <CriticalErrorOverlay
        error={isSessionError ? (sessionError as Error) : null}
        onRetry={refetchSession}
        title="เกิดข้อผิดพลาดในการเชื่อมต่อ"
        message="ไม่สามารถเชื่อมต่อกับเซสชั่นการขายได้ กรุณาลองใหม่อีกครั้ง"
      />
      <CriticalErrorOverlay
        error={isCartError ? cartError : null}
        onRetry={refetchCart}
        title="เกิดข้อผิดพลาดกับตะกร้าสินค้า"
        message="ไม่สามารถเชื่อมต่อกับเซิร์ฟเวอร์ได้ กรุณาตรวจสอบการเชื่อมต่ออินเทอร์เน็ตแล้วลองใหม่อีกครั้ง"
      />

      <POSLockScreen isLocked={isLockedScreen} onUnlock={handleUnlockScreen} correctPin={POS_PIN} />

      <TopBarComponent
        activePosOperationMode={activePosOperationMode}
        setActivePosOperationMode={setActivePosOperationMode}
        currentIssuer={currentIssuer}
        setCurrentIssuer={handleSetCurrentIssuer}
        allStaff={employees || []}
      />

      <div className="flex flex-1 overflow-hidden pb-16 md:pb-0">
        <div
          id="pos-page-grid"
          className="flex h-full flex-1 flex-col gap-2 overflow-y-auto p-2 md:grid md:grid-cols-24 md:overflow-hidden"
        >
          <div
            id="pos-selling-details-section"
            className="no-scrollbar order-1 shrink-0 overflow-y-auto rounded-lg md:order-none md:col-span-12 md:shrink lg:col-span-16"
          >
            <ProductCategory
              onAddProduct={addProductToCart}
              availableStock={availableStock}
              isAdding={isAdding}
              addingProductId={addingProductId}
            />
          </div>

          <div
            id="pos-selling-action-section"
            className="order-2 flex w-full shrink-0 flex-col gap-2 overflow-hidden md:order-none md:col-span-12 md:flex-1 md:shrink lg:col-span-8"
          >
            <SellingAction
              selectedProductsMap={selectedProducts}
              updateCart={() => {}}
              currentCustomer={currentCustomer}
              appliedDiscounts={appliedDiscounts}
              priceAdjustmentDiscounts={priceAdjustmentDiscounts}
              onDiscountsChange={setAppliedDiscounts}
              onOpenRetailPayment={handleOpenRetailPayment}
              productsMap={productsMap}
              hasActiveSession={(paymentSession?.transactions?.length ?? 0) > 0}
              onRemoveItem={handleRemoveFromCart}
              onRenewItem={handleRenewItem}
              onUpdateItem={handleUpdateItem}
              onAddByBarcode={handleAddByBarcode}
              isLoading={
                isCartLoading ||
                isRemoving ||
                isAdding ||
                isRenewing ||
                isUpdating ||
                isAddingByBarcode ||
                isCheckingOut ||
                isSessionLoading ||
                isCancelingCheckout ||
                isAddingPayment
              }
              vatMode={vatMode}
              setVatMode={setVatModeState}
              vatRate={vatRate}
              setVatRate={setVatRateState}
              withholdingTaxPercent={withholdingTaxPercent}
              setWithholdingTaxPercent={setWithholdingTaxPercentState}
              withholdingTaxVatMode={withholdingTaxVatMode}
              setWithholdingTaxVatMode={setWithholdingTaxVatModeState}
              isTaxInvoice={isTaxInvoice}
              setIsTaxInvoice={setIsTaxInvoice}
              isWithholdingTax={isWithholdingTax}
              setIsWithholdingTax={setIsWithholdingTax}
            />
          </div>
        </div>

        <div className="hidden md:block">
          <SidebarMenu
            onOpenCustomerModal={() => setIsCustomerModalOpen(true)}
            onOpenDiscountModal={() => setIsDiscountModalOpen(true)}
            onOpenCashDrawerModal={() => setIsCashDrawerModalOpen(true)}
            onOpenSummaryModal={() => setIsSummaryModalOpen(true)}
            onOpenCompanyPayment={handleOpenCompanyPayment}
            onOpenHistoryModal={() => setIsHistoryModalOpen(true)}
            onLockScreen={() => setIsLockedScreen(true)}
            onClearCart={() => {
              confirmation.showConfirmation({
                title: "ล้างข้อมูลการขาย",
                message: "คุณต้องการล้างข้อมูลการขายทั้งหมดหรือไม่?",
                type: "warning",
                confirmText: "ยืนยัน",
                showCancel: true,
                onConfirm: () => {
                  setCurrentCustomer(null);
                  setAppliedDiscounts([]);
                  setPriceOverrides(new Map());
                },
              });
            }}
          />
        </div>
      </div>

      {/* --- MODALS --- */}
      <PosHistoryModal
        isOpen={isHistoryModalOpen}
        onClose={() => setIsHistoryModalOpen(false)}
        onPrint={handleHistoryPrint}
        _onEdit={handleHistoryEdit}
        onDelete={handleHistoryDelete}
        employeeId={currentIssuer.staffId}
        allStaff={employees || []}
      />

      <PaymentModal
        isOpen={isPaymentModalOpen}
        onClose={handleClosePaymentModal}
        onSavePaymentMethods={handleSavePaymentMethods}
        onConfirmPayment={handleConfirmPayment}
        isSaving={isAddingPayment}
        onCancelTransaction={handleCancelPaymentProcess}
        totalToPay={paymentModalTotal}
        paymentSession={paymentSession}
        onPaymentSuccess={handlePaymentSuccess}
        onFinishTransaction={handleFinishTransaction}
        onPrintShortReceipt={handlePrintShortReceipt}
        onPrintFullReceipt={handlePrintFullReceipt}
        onSendEReceipt={handleSendEReceipt}
        vatMode={vatMode}
        setVatMode={setVatMode}
        withholdingTaxPercent={withholdingTaxPercent}
        setWithholdingTaxPercent={setWithholdingTaxPercent}
        withholdingTaxVatMode={withholdingTaxVatMode}
        setWithholdingTaxVatMode={setWithholdingTaxVatMode}
        paymentMethod={paymentMethod}
        setPaymentMethod={setPaymentMethod}
        initialPayments={restoredPayments}
        currentCustomer={currentCustomer}
        onUpdateCustomer={(updatedCustomer) => {
          setCurrentCustomer(updatedCustomer);
        }}
        onSelectMember={() => {
          setIsSelectingMemberForPayment(true);
          setIsPaymentModalOpen(false);
          setIsCustomerModalOpen(true);
        }}
        isProcessingPayment={isProcessingPayment}
      />

      <CompanyPaymentModal
        isOpen={isCompanyPaymentModalOpen}
        onClose={handleClosePaymentModal}
        onCancelTransaction={handleCancelPaymentProcess}
        onSavePaymentMethods={handleSavePaymentMethods}
        onConfirmPayment={handleConfirmPayment}
        isSaving={isAddingPayment}
        totalToPay={paymentModalTotal}
        paymentSession={paymentSession}
        onPaymentSuccess={handlePaymentSuccess}
        onFinishTransaction={handleFinishTransaction}
        onPrintShortReceipt={handlePrintShortReceipt}
        onPrintFullReceipt={handlePrintFullReceipt}
        onSendEReceipt={handleSendEReceipt}
        vatMode={vatMode}
        setVatMode={setVatMode}
        withholdingTaxPercent={withholdingTaxPercent}
        setWithholdingTaxPercent={setWithholdingTaxPercent}
        withholdingTaxVatMode={withholdingTaxVatMode}
        setWithholdingTaxVatMode={setWithholdingTaxVatMode}
        paymentMethod={paymentMethod}
        setPaymentMethod={setPaymentMethod}
        initialPayments={restoredPayments}
        isProcessingPayment={isProcessingPayment}
      />

      <Modal
        isOpen={!!paymentSuccessData}
        onClose={() => {}} // Prevent closing by clicking outside
        showCloseButton={false}
        className="flex h-auto w-full max-w-2xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl dark:bg-gray-900"
      >
        {paymentSuccessData && (
          <SuccessScreen
            changeAmount={lastChange}
            onFinishTransaction={handleFinishTransaction}
            onPrintShortReceipt={handlePrintReceiptFromSuccess}
            onPrintFullReceipt={handlePrintReceiptFromSuccess}
            onSendEReceipt={handleSendEReceipt}
          />
        )}
      </Modal>

      <SummaryModal
        isOpen={isSummaryModalOpen}
        onClose={() => {
          setIsSummaryModalOpen(false);
          setHistoryPrintItem(null);
        }}
        onOpenCustomerSearch={() => setIsCustomerModalOpen(true)}
        items={summaryItems}
        customer={summaryCustomer}
        subtotal={summarySubtotal}
        total={summaryTotal}
        billIssuers={employees || []}
        currentIssuer={currentIssuer}
        discounts={historyPrintItem ? [] : allDiscounts}
        // Derived Props for SummaryModal
        vatMode={historyPrintItem ? (historyPrintItem.vatMode as VatCalculationMode) : vatMode}
        setVatMode={historyPrintItem ? () => {} : setVatMode}
        vatRate={historyPrintItem ? historyPrintItem.vatPercent : vatRate}
        setVatRate={historyPrintItem ? () => {} : setVatRate}
        withholdingTaxPercent={historyPrintItem ? historyPrintItem.withholdingTaxPercent : withholdingTaxPercent}
        setWithholdingTaxPercent={historyPrintItem ? () => {} : setWithholdingTaxPercent}
        withholdingTaxVatMode={
          historyPrintItem
            ? historyPrintItem.withholdingTaxMode === "off"
              ? "pre-vat"
              : (historyPrintItem.withholdingTaxMode as "pre-vat" | "post-vat")
            : withholdingTaxVatMode
        }
        setWithholdingTaxVatMode={historyPrintItem ? () => {} : setWithholdingTaxVatMode}
        isTaxInvoice={historyPrintItem ? historyPrintItem.isTaxInvoice : isTaxInvoice}
        setIsTaxInvoice={historyPrintItem ? () => {} : setIsTaxInvoice}
        isWithholdingTax={historyPrintItem ? historyPrintItem.withholdingTaxMode !== "off" : isWithholdingTax}
        setIsWithholdingTax={historyPrintItem ? () => {} : setIsWithholdingTax}
        paymentMethod={paymentMethod}
        onUpdateCustomer={(updatedCustomer) => setCurrentCustomer(updatedCustomer)}
      />

      <CustomerModal
        isOpen={isCustomerModalOpen}
        onClose={() => {
          setIsCustomerModalOpen(false);
          if (isSelectingMemberForPayment) {
            setIsSelectingMemberForPayment(false);
            setIsPaymentModalOpen(true);
          }
        }}
        onSelectCustomer={handleCustomerSelect}
        customers={customers}
        onAddNewCustomer={handleAddNewCustomer}
      />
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
      <DiscountModal
        isOpen={isDiscountModalOpen}
        onClose={() => setIsDiscountModalOpen(false)}
        initialDiscounts={appliedDiscounts}
        onApplyDiscounts={setAppliedDiscounts}
      />
      <CashDrawerModal
        isOpen={isCashDrawerModalOpen}
        onClose={() => setIsCashDrawerModalOpen(false)}
        onConfirm={handleCashDrawerActivity}
      />
      <FooterComponent
        onOpenCustomerModal={() => setIsCustomerModalOpen(true)}
        onOpenDiscountModal={() => setIsDiscountModalOpen(true)}
        onOpenCashDrawerModal={() => setIsCashDrawerModalOpen(true)}
        onOpenSummaryModal={() => setIsSummaryModalOpen(true)}
        onOpenRetailPayment={handleOpenRetailPayment}
      />
    </div>
  );
}
