"use client";

import React, { useState, useCallback, useRef, useEffect } from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { ShowcaseProduct } from "@/data/products";
import algeriaData from "@/data/algeria.json";
import { defaultZonePrices, defaultStopdeskZonePrices } from "@/data/wilayas";
import { DeliveryType } from "@/data/deliveryPrices";
import { useMetaEvents } from "@/hooks/useMetaEvents";
import { useTiktokEvents } from "@/hooks/useTiktokEvents";
import Image from "next/image";
import { ShieldCheck, PackageOpen, Truck, Banknote, Ruler, Globe2, CheckCircle2, Eye, ArrowLeft, Sparkles, Building2, Home, Star, Flame, Zap, RotateCw, MapPin, Lightbulb, Check, ShoppingBag, X, Tag } from "lucide-react";
import Reviews from "@/components/home/Reviews";
import SizeGuide from "@/components/home/SizeGuide";
import { getOrderSource, initAttribution } from "@/lib/attribution";

interface ProductShowcaseProps {
  variants: ShowcaseProduct[];
  singlePrice: number;
  originalPrice?: number;
  bundlePrice: number;
  triplePrice?: number;
  upsellPrice?: number;
  sizes?: string[];
  hasColorSelector?: boolean;
  hasSizeSelector?: boolean;
  hasBagUpsell?: boolean;
  zonePrices?: Record<number, number>;
  stopdeskZonePrices?: Record<number, number>;
  showReviews?: boolean;
  // Real product identity for accurate Meta pixel tracking
  productId?: string | number;
  productSlug?: string;
  productName?: string;
  productCategory?: string;
}

const sizeChart = [
  { size: "XS", height: "155–165 cm", weight: "45–55 kg", chest: "84–88 cm" },
  { size: "S", height: "160–170 cm", weight: "50–60 kg", chest: "90 cm" },
  { size: "M", height: "170–175 cm", weight: "60–70 kg", chest: "96 cm" },
  { size: "L", height: "175–180 cm", weight: "70–80 kg", chest: "102 cm" },
  { size: "XL", height: "180–185 cm", weight: "80–90 kg", chest: "108 cm" },
];

/* ──── BACKPACK UPSELL IMAGES ──── */
const backpackImages = ["/products/sac_a_dos_2.jpg", "/products/sac_a_dos_1.jpg"];

/* ──── TRUST BADGES DATA ──── */
const trustBadges = [
  { icon: ShieldCheck, title: "ضمان الجودة", desc: "استبدال مجاني خلال 48 ساعة" },
  { icon: PackageOpen, title: "الفتح قبل الدفع", desc: "تقدر تفتح الطرد وتشوف قبل ما تدفع" },
  { icon: Truck, title: "توصيل 58 ولاية", desc: "لكل الولايات بأسعار مدروسة" },
  { icon: Banknote, title: "الدفع عند الاستلام", desc: "ما تدفع حتى توصلك القطعة" },
];

const ProductShowcase: React.FC<ProductShowcaseProps> = ({
  variants,
  singlePrice,
  originalPrice,
  bundlePrice,
  triplePrice,
  upsellPrice: upsellPriceProp,
  sizes: sizesProp,
  hasColorSelector = false,
  hasSizeSelector = true,
  hasBagUpsell = true,
  zonePrices = defaultZonePrices,
  stopdeskZonePrices = defaultStopdeskZonePrices,
  showReviews = true,
  productId,
  productSlug,
  productName,
  productCategory,
}) => {
  const router = useRouter();
  const showSizes = hasSizeSelector && sizesProp && sizesProp.length > 0;
  const availableSizes = React.useMemo(
    () => (sizesProp && sizesProp.length > 0 ? sizesProp : ["S", "M", "L", "XL"]),
    [sizesProp]
  );
  const { sendEvent } = useMetaEvents();
  const { sendTiktokEvent } = useTiktokEvents();
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedSize, setSelectedSize] = useState(availableSizes[1] || availableSizes[0] || "");
  const effectiveTriplePrice = triplePrice ?? (productSlug === "debardeur-nike-dri-fit" || productName?.includes("Débardeur") || variants[0]?.name?.includes("Débardeur") ? 4500 : undefined);
  const effectiveBundlePrice = (productSlug === "debardeur-nike-dri-fit" || productName?.includes("Débardeur") || variants[0]?.name?.includes("Débardeur")) && (bundlePrice === 4500 || !bundlePrice) ? 3100 : bundlePrice;
  const effectiveUpsellPrice = upsellPriceProp ?? 2700;

  const isChineseJacketProduct =
    productSlug === "chinese-jacket" ||
    productSlug === "veste-chinese-style-importation" ||
    productName?.toLowerCase().includes("chinese") ||
    variants[0]?.name?.toLowerCase().includes("chinese");

  const upsellImages = backpackImages;
  const upsellBadgeText = "عرض خاص: أضف حقيبة ظهر Nike لطلبك!";
  const upsellTitleText = "حقيبة ظهر Nike \"Just Do It\"";
  const upsellItemLabel = "Sac à dos Nike Just Do It";
  const upsellOriginalPriceText = "3,900 DA";
  const upsellSavingsText = "وفّر 1200 دج";

  const upsellYesButtonText = `نعم! أضف الحقيبة (بـ ${effectiveUpsellPrice.toLocaleString("en")} دج)`;

  const upsellNoButtonText = "لا شكراً، تأكيد طلب الطقم فقط";

  const isImportedProduct =
    productSlug === "chinese-jacket" ||
    productSlug === "veste-chinese-style-importation" ||
    productCategory === "importation" ||
    variants.some((v) => v.tag === "Importation High Quality");

  const [selectedQuantity, setSelectedQuantity] = useState<1 | 2 | 3>(1);
  const [selectedWilaya, setSelectedWilaya] = useState("");
  const [selectedCommune, setSelectedCommune] = useState("");
  const [deliveryType, setDeliveryType] = useState<DeliveryType>("domicile");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [orderSuccess, setOrderSuccess] = useState(false);
  const [orderError, setOrderError] = useState("");
  const [sizeGuideOpen, setSizeGuideOpen] = useState(false);
  const [hasTrackedAddToCart, setHasTrackedAddToCart] = useState(false);
  const [isFormInView, setIsFormInView] = useState(false);

  // Upsell states
  const [showUpsellModal, setShowUpsellModal] = useState(false);
  const [upsellShown, setUpsellShown] = useState(false);
  const [confirmedUpsell, setConfirmedUpsell] = useState(false);
  const [upsellImgIdx, setUpsellImgIdx] = useState(0);
  const formRef = useRef<HTMLFormElement>(null);
  const animating = useRef(false);
  const abandonedLeadSent = useRef(false);
  const formNameRef = useRef("");
  const formPhoneRef = useRef("");

  const item = variants[currentIndex];
  const disabledSizesForCurrentColor = React.useMemo(
    () => (Array.isArray(item?.disabledSizes) ? item.disabledSizes : []),
    [item]
  );
  const isSizeAvailable = useCallback(
    (s: string) => !disabledSizesForCurrentColor.includes(s),
    [disabledSizesForCurrentColor]
  );

  // Auto-switch to an available size when switching color or when current size is deactivated
  useEffect(() => {
    if (!showSizes) return;
    if (!selectedSize || !isSizeAvailable(selectedSize) || !availableSizes.includes(selectedSize)) {
      const firstAvailable = availableSizes.find((s) => isSizeAvailable(s));
      if (firstAvailable) {
        setSelectedSize(firstAvailable);
      }
    }
  }, [currentIndex, variants, availableSizes, showSizes, selectedSize, isSizeAvailable]);

  const uniqueColors = React.useMemo(() => {
    const map = new Map<string, { name: string; swatch: string; firstIdx: number }>();
    variants.forEach((v, idx) => {
      const cName = v.colorName || v.tag || "Noir";
      if (!map.has(cName)) {
        map.set(cName, { name: cName, swatch: v.swatch || "#111111", firstIdx: idx });
      }
    });
    return Array.from(map.values());
  }, [variants]);

  // ── Track ViewContent on page load ──
  useEffect(() => {
    initAttribution();
    const trackingId = productId ?? productSlug ?? String(variants[0]?.id);
    const trackingName = productName ?? variants[0]?.name;
    const trackingCategory = productCategory ?? variants[0]?.productType;
    sendEvent("ViewContent", {
      value: singlePrice,
      currency: "DZD",
      contentIds: [String(trackingId)],
      contentName: trackingName,
      contentCategory: trackingCategory,
      contentType: "product",
    });
    sendTiktokEvent("ViewContent", {
      value: singlePrice,
      currency: "DZD",
      contentIds: [String(trackingId)],
      contentName: trackingName,
      contentCategory: trackingCategory,
      contentType: "product",
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── Intersection Observer for Sticky CTA ──
  useEffect(() => {
    if (!formRef.current) return;
    const observer = new IntersectionObserver(([entry]) => {
      setIsFormInView(entry.isIntersecting);
    }, { threshold: 0.1 });
    observer.observe(formRef.current);
    return () => observer.disconnect();
  }, []);

  const communesForWilaya = selectedWilaya
    ? algeriaData.communes.filter(
        (c: { wilaya_id: string }) => c.wilaya_id.toString() === selectedWilaya
      )
    : [];
  const selectedWilayaObj = algeriaData.wilayas.find(
    (w: { wilaya_id: string; zone: number }) => w.wilaya_id.toString() === selectedWilaya
  );
  const wilayaZone = selectedWilayaObj ? (selectedWilayaObj as { zone: number }).zone : 2;

  const domicileDeliveryPrice = selectedWilaya
    ? (zonePrices[wilayaZone] ?? defaultZonePrices[wilayaZone] ?? 700)
    : 0;

  const stopdeskDeliveryPrice = selectedWilaya
    ? (stopdeskZonePrices[wilayaZone] ?? defaultStopdeskZonePrices[wilayaZone] ?? 400)
    : 0;

  const deliveryPrice = selectedWilaya
    ? (deliveryType === "stopdesk" ? stopdeskDeliveryPrice : domicileDeliveryPrice)
    : 0;

  const productPrice = selectedQuantity === 3 && effectiveTriplePrice ? effectiveTriplePrice : selectedQuantity === 2 ? effectiveBundlePrice : singlePrice;
  const totalPrice = productPrice + deliveryPrice;

  // ── Abandoned Lead Detection ──
  const sendAbandonedLead = useCallback(() => {
    const name = formNameRef.current;
    const phone = formPhoneRef.current;
    if (!name || !phone || orderSuccess || isSubmitting || abandonedLeadSent.current) return;
    abandonedLeadSent.current = true;

    const wilayaObj = algeriaData.wilayas.find(
      (w: { wilaya_id: string; wilaya_name_latin: string }) => w.wilaya_id.toString() === selectedWilaya
    );
    const payload = JSON.stringify({
      name,
      phone,
      wilaya: wilayaObj ? `${wilayaObj.wilaya_id} - ${wilayaObj.wilaya_name_latin}` : selectedWilaya || null,
      commune: selectedCommune || null,
      deliveryType,
      item: variants[currentIndex]?.name,
      color: variants[currentIndex]?.colorName || variants[currentIndex]?.tag,
      size: selectedSize,
      quantity: selectedQuantity,
      price: `${productPrice.toLocaleString('en')} DA`,
      delivery: deliveryPrice,
      total: selectedWilaya ? `${totalPrice.toLocaleString('en')} DA` : null,
    });

    if (navigator.sendBeacon) {
      navigator.sendBeacon('/api/abandoned-lead', new Blob([payload], { type: 'application/json' }));
    } else {
      fetch('/api/abandoned-lead', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: payload, keepalive: true }).catch(() => {});
    }
  }, [selectedWilaya, selectedCommune, deliveryType, selectedSize, selectedQuantity, productPrice, deliveryPrice, totalPrice, currentIndex, orderSuccess, isSubmitting, variants]);

  useEffect(() => {
    const handleBeforeUnload = () => sendAbandonedLead();
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') sendAbandonedLead();
    };

    window.addEventListener('beforeunload', handleBeforeUnload);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [sendAbandonedLead]);

  const navigate = useCallback(
    (dir: number) => {
      if (animating.current) return;
      animating.current = true;
      setCurrentIndex((prev) => {
        const next = prev + dir;
        if (next < 0) return variants.length - 1;
        if (next >= variants.length) return 0;
        return next;
      });
      setTimeout(() => {
        animating.current = false;
      }, 600);
    },
    [variants.length]
  );

  const switchTo = useCallback(
    (idx: number) => {
      if (animating.current || idx === currentIndex) return;
      animating.current = true;
      setCurrentIndex(idx);
      setTimeout(() => {
        animating.current = false;
      }, 600);
    },
    [currentIndex]
  );

  const submitBaseOrder = async (trackPurchase: boolean = true): Promise<boolean> => {
    setIsSubmitting(true);
    setOrderError("");

    const baseItemName = item.name;

    try {
      const res = await fetch("/api/order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: formNameRef.current,
          phone: formPhoneRef.current,
          wilaya: selectedWilaya,
          commune: selectedCommune,
          deliveryType,
          item: baseItemName,
          color: item.colorName || item.tag,
          size: selectedSize,
          quantity: selectedQuantity,
          price: productPrice,
          delivery: deliveryPrice,
          total: totalPrice,
          source: getOrderSource(),
        }),
      });

      if (res.status === 429) {
        const data = await res.json();
        setOrderError(data.error || "لقد قمت بطلب مؤخراً. يرجى المحاولة بعد 48 ساعة.");
        setIsSubmitting(false);
        return false;
      }
      if (!res.ok) throw new Error("Order failed");

      if (trackPurchase) {
        const purchaseId = productId ?? productSlug ?? String(item.id);
        const purchaseName = productName ?? baseItemName;
        const purchaseCategory = productCategory ?? item.productType;
        sendEvent("Purchase", {
          value: totalPrice,
          currency: "DZD",
          contentIds: [String(purchaseId)],
          contentName: purchaseName,
          contentCategory: purchaseCategory,
          contentType: "product",
        });
        sendTiktokEvent("Purchase", {
          value: totalPrice,
          currency: "DZD",
          contentIds: [String(purchaseId)],
          contentName: purchaseName,
          contentCategory: purchaseCategory,
          contentType: "product",
        });
      }

      setIsSubmitting(false);
      return true;
    } catch (err) {
      console.error("Order failed:", err);
      setIsSubmitting(false);
      setOrderError("حدث خطأ. يرجى المحاولة مرة أخرى.");
      return false;
    }
  };

  const executeUpsellDecision = async (includeUpsell: boolean) => {
    setShowUpsellModal(false);

    if (includeUpsell) {
      setIsSubmitting(true);
      try {
        await fetch("/api/order", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: formNameRef.current,
            phone: formPhoneRef.current,
            wilaya: selectedWilaya,
            commune: selectedCommune,
            deliveryType,
            item: `[UPSELL] ${upsellItemLabel}`,
            color: "Noir",
            size: "Unique",
            quantity: 1,
            price: effectiveUpsellPrice,
            delivery: 0,
            total: effectiveUpsellPrice,
            isUpsell: true,
            source: getOrderSource(),
          }),
        });

        setConfirmedUpsell(true);
      } catch (err) {
        console.error("Upsell order submit failed:", err);
      } finally {
        setIsSubmitting(false);
      }
    } else {
      setConfirmedUpsell(false);
    }

    setOrderSuccess(true);
  };

  const handleOrderSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    // Determine if it's a bag product
    const isBagProduct =
      productSlug?.includes("sac") ||
      productName?.toLowerCase().includes("sac") ||
      item?.name?.toLowerCase().includes("sac") ||
      productCategory === "bags";

    // Determine if it's a Nike product (checking explicitly for related brands too)
    const searchString = `${productSlug} ${productName} ${item?.name}`.toLowerCase();
    const isNikeProduct = 
      searchString.includes("nike") || 
      searchString.includes("nocta") || 
      searchString.includes("jordan") || 
      searchString.includes("air max") ||
      searchString.includes("air-max");

    const shouldShowUpsell = hasBagUpsell && !isBagProduct;
    const shouldRouteToDedicatedUpsell = isNikeProduct && shouldShowUpsell;

    // 1. Submit the base normal order first
    // Always fire pixel Purchase event here for the base product
    const success = await submitBaseOrder(true);
    if (!success) return;

    if (shouldRouteToDedicatedUpsell) {
      const queryParams = new URLSearchParams({
        name: formNameRef.current,
        phone: formPhoneRef.current,
        wilaya: selectedWilaya,
        commune: selectedCommune,
        deliveryType
      });
      router.push(`/upsell/sacoche?${queryParams.toString()}`);
      return;
    }

    // 2. Check if upsell modal should be offered
    if (shouldShowUpsell && !upsellShown) {
      setUpsellShown(true);
      setShowUpsellModal(true);
      return;
    }

    // 3. Otherwise show success modal immediately
    setConfirmedUpsell(false);
    setOrderSuccess(true);
  };

  /* ──── SHARED SUB-COMPONENTS ──── */

  const TrustBadgesRow = ({ compact = false }: { compact?: boolean }) => (
    <div className={`grid ${compact ? "grid-cols-2 gap-2" : "grid-cols-4 gap-3"}`} dir="rtl">
      {trustBadges.map((b, i) => (
        <div
          key={i}
          className={`flex flex-col items-center text-center rounded-2xl border border-white/10 bg-white/5 backdrop-blur-sm ${compact ? "p-3 gap-1.5" : "p-4 gap-2"}`}
        >
          <div className={`text-accent ${compact ? "w-6 h-6" : "w-8 h-8"}`}>
            <b.icon className="w-full h-full stroke-[1.5]" />
          </div>
          <span className={`text-white font-bold ${compact ? "text-[10px]" : "text-xs"}`}>{b.title}</span>
          <span className={`text-white/40 ${compact ? "text-[8px] leading-tight" : "text-[10px] leading-tight"}`}>{b.desc}</span>
        </div>
      ))}
    </div>
  );

  const QualityBanner = ({ isMobile = false }: { isMobile?: boolean }) => {
    return (
      <div
        className={`bg-gradient-to-r ${
          isImportedProduct
            ? "from-amber-500/15 via-white/5 to-amber-500/15 border-amber-500/30"
            : "from-white/10 via-white/5 to-white/10 border-white/15"
        } border rounded-2xl ${isMobile ? "p-3.5" : "p-3"} text-right shadow-lg backdrop-blur-md relative z-10`}
        dir="rtl"
      >
        {isImportedProduct && (
          <div className="flex items-center justify-between gap-2 mb-1.5 border-b border-white/10 pb-1.5">
            <span className="bg-amber-400 text-black text-[9px] font-black px-2.5 py-0.5 rounded-full uppercase tracking-wider shadow-sm flex items-center gap-1">
              <ShieldCheck className="w-3 h-3 text-black" />
              Importation High Quality
            </span>
            <span className="text-amber-400 text-xs font-black flex items-center gap-1">
              <Sparkles className="w-3.5 h-3.5" />
              ضمان الجودة المستوردة
            </span>
          </div>
        )}
        {item.desc ? (
          <p className="text-white font-medium text-xs leading-relaxed mb-1.5" style={{ fontFamily: "var(--font-dm)" }}>
            {item.desc}
          </p>
        ) : null}
        {isImportedProduct && (
          <div className="flex items-center justify-start gap-1.5 text-[10px] text-amber-300 font-bold bg-amber-500/10 px-2.5 py-1 rounded-xl w-fit border border-amber-500/20">
            <CheckCircle2 className="w-3.5 h-3.5 text-amber-400" />
            <span>سلعة مستوردة 100% — مشي كيمـا اللوكـال</span>
          </div>
        )}
      </div>
    );
  };

  const DeliveryOptionSelector = () => {
    if (!selectedWilaya) return null;
    const rates = { domicile: domicileDeliveryPrice, stopdesk: stopdeskDeliveryPrice };

    return (
      <div className="flex flex-col gap-3 w-full relative z-10 p-3.5 my-1.5 rounded-2xl bg-gradient-to-b from-amber-500/15 via-white/[0.05] to-white/[0.02] border border-amber-400/35 shadow-xl backdrop-blur-md" dir="rtl">
        {/* Remarkable Header with Amber Accent */}
        <div className="flex items-center justify-between px-0.5">
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 rounded-lg bg-amber-400/20 border border-amber-400/40 flex items-center justify-center text-amber-400 shadow-sm">
              <Truck className="w-3.5 h-3.5 text-amber-400" />
            </div>
            <span className="text-amber-400 text-xs font-black font-heading tracking-wide">
              طريقة واستلام التوصيل
            </span>
          </div>
          <span className="text-[10px] font-bold text-amber-300 bg-amber-400/15 border border-amber-400/30 px-2 py-0.5 rounded-full">
            اختر المناسب لك
          </span>
        </div>

        {/* 2 Options Cards Grid */}
        <div className="grid grid-cols-2 gap-2.5">
          {/* Domicile option */}
          <button
            type="button"
            onClick={() => setDeliveryType("domicile")}
            className={`flex flex-col items-start text-right p-3 rounded-xl border transition-all duration-200 relative overflow-hidden cursor-pointer ${
              deliveryType === "domicile"
                ? "bg-white text-black border-white shadow-[0_0_20px_rgba(255,255,255,0.3)] ring-2 ring-white scale-[1.01]"
                : "bg-black/30 text-white border-white/10 hover:border-amber-400/40 hover:bg-black/40 opacity-85"
            }`}
          >
            <div className="flex items-center justify-between w-full mb-1.5">
              <div className="flex items-center gap-1.5">
                <Home className={`w-4 h-4 ${deliveryType === "domicile" ? "text-black" : "text-amber-400"}`} />
                <span className={`font-black text-xs ${deliveryType === "domicile" ? "text-black" : "text-white"}`}>
                  توصيل للمنزل
                </span>
              </div>
              <div
                className={`w-3.5 h-3.5 rounded-full border flex items-center justify-center transition-colors ${
                  deliveryType === "domicile"
                    ? "border-black bg-black text-white"
                    : "border-white/30 bg-white/5"
                }`}
              >
                {deliveryType === "domicile" && (
                  <div className="w-1.5 h-1.5 rounded-full bg-white" />
                )}
              </div>
            </div>
            <div className="flex items-baseline justify-between w-full mt-1">
              <span className={`text-[10px] ${deliveryType === "domicile" ? "text-black/70 font-bold" : "text-white/50"}`}>
                لباب الدار
              </span>
              <span
                className={`text-xs font-black tabular-nums font-mono px-1.5 py-0.5 rounded-md ${
                  deliveryType === "domicile"
                    ? "bg-black/10 text-black"
                    : "bg-amber-400/15 text-amber-300 font-bold"
                }`}
              >
                {rates.domicile} DA
              </span>
            </div>
          </button>

          {/* Stopdesk / Bureau option */}
          <button
            type="button"
            onClick={() => setDeliveryType("stopdesk")}
            className={`flex flex-col items-start text-right p-3 rounded-xl border transition-all duration-200 relative overflow-hidden cursor-pointer ${
              deliveryType === "stopdesk"
                ? "bg-white text-black border-white shadow-[0_0_20px_rgba(255,255,255,0.3)] ring-2 ring-white scale-[1.01]"
                : "bg-black/30 text-white border-white/10 hover:border-amber-400/40 hover:bg-black/40 opacity-85"
            }`}
          >
            <div className="flex items-center justify-between w-full mb-1.5">
              <div className="flex items-center gap-1.5">
                <Building2 className={`w-4 h-4 ${deliveryType === "stopdesk" ? "text-black" : "text-amber-400"}`} />
                <span className={`font-black text-xs ${deliveryType === "stopdesk" ? "text-black" : "text-white"}`}>
                  استلام من المكتب
                </span>
              </div>
              <div
                className={`w-3.5 h-3.5 rounded-full border flex items-center justify-center transition-colors ${
                  deliveryType === "stopdesk"
                    ? "border-black bg-black text-white"
                    : "border-white/30 bg-white/5"
                }`}
              >
                {deliveryType === "stopdesk" && (
                  <div className="w-1.5 h-1.5 rounded-full bg-white" />
                )}
              </div>
            </div>
            <div className="flex items-baseline justify-between w-full mt-1">
              <span className={`text-[10px] ${deliveryType === "stopdesk" ? "text-black/70 font-bold" : "text-white/50"}`}>
                Stop Desk
              </span>
              <span
                className={`text-xs font-black tabular-nums font-mono px-1.5 py-0.5 rounded-md ${
                  deliveryType === "stopdesk"
                    ? "bg-black/10 text-black"
                    : "bg-amber-400/15 text-amber-300 font-bold"
                }`}
              >
                {rates.stopdesk} DA
              </span>
            </div>
          </button>
        </div>

        {/* Selected Mode Detail Info Banner */}
        <div className="bg-black/40 border border-white/10 rounded-xl px-3 py-2">
          {deliveryType === "stopdesk" ? (
            <p className="text-[11px] text-amber-200/90 font-medium flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <span>استلام الطرد بنفسك من أقرب مكتب شحن (Stop Desk) لولايتك</span>
            </p>
          ) : (
            <p className="text-[11px] text-emerald-300/90 font-medium flex items-center gap-1.5">
              <Truck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span>التوصيل مباشرة إلى عنوانك أو باب منزلك</span>
            </p>
          )}
        </div>
      </div>
    );
  };

  const SizeRecommender = ({ onClose }: { onClose: () => void }) => (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[90] flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div className="absolute inset-0 bg-black/70 backdrop-blur-md" />
      <motion.div
        initial={{ opacity: 0, scale: 0.9, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.9, y: 20 }}
        transition={{ type: "spring", stiffness: 300, damping: 25 }}
        className="relative z-10 bg-[#1a1a1a] rounded-3xl w-full max-w-sm p-6 border border-white/10 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
        dir="rtl"
      >
        <div className="flex items-center justify-between mb-5">
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-xl bg-accent/15 flex items-center justify-center">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#fbbf24" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M2 7l4.41-4.41A2 2 0 017.83 2h8.34a2 2 0 011.42.59L22 7" /><path d="M4 12v8a2 2 0 002 2h12a2 2 0 002-2v-8" /><path d="M15 22v-4a2 2 0 00-2-2h-2a2 2 0 00-2 2v4" /><path d="M2 7h20" /><path d="M22 7v3a2 2 0 01-2 2 2.7 2.7 0 01-1.59-.63.7.7 0 00-.82 0A2.7 2.7 0 0116 12a2.7 2.7 0 01-1.59-.63.7.7 0 00-.82 0A2.7 2.7 0 0112 12a2.7 2.7 0 01-1.59-.63.7.7 0 00-.82 0A2.7 2.7 0 018 12a2.7 2.7 0 01-1.59-.63.7.7 0 00-.82 0A2.7 2.7 0 014 12a2 2 0 01-2-2V7" /></svg>
            </div>
            <h3 className="text-white font-black text-lg" style={{ fontFamily: "var(--font-heading)" }}>دليل المقاسات</h3>
          </div>
          <button onClick={onClose} className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center text-white/60 hover:text-white hover:bg-white/20 transition-all">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><path d="M18 6L6 18M6 6l12 12" /></svg>
          </button>
        </div>
        <div className="bg-accent/10 border border-accent/20 rounded-xl p-3 mb-4">
          <p className="text-accent text-[11px] font-bold mb-0.5 flex items-center gap-1.5">
            <Lightbulb className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <span>نصيحة سريعة</span>
          </p>
          <p className="text-white/60 text-[10px] leading-relaxed">إذا كنت بين مقاسين، اختر المقاس الأكبر للراحة المثالية.</p>
        </div>
        <div className="overflow-hidden rounded-xl border border-white/10">
          <table className="w-full text-center" dir="ltr">
            <thead>
              <tr className="bg-white/10">
                <th className="py-2.5 px-3 text-[11px] font-bold text-accent uppercase tracking-wider">Size</th>
                <th className="py-2.5 px-3 text-[11px] font-bold text-white/60 uppercase tracking-wider">الطول</th>
                <th className="py-2.5 px-3 text-[11px] font-bold text-white/60 uppercase tracking-wider">الوزن</th>
                <th className="py-2.5 px-3 text-[11px] font-bold text-white/60 uppercase tracking-wider">الصدر</th>
              </tr>
            </thead>
            <tbody>
              {sizeChart
                .filter((row) => !availableSizes || availableSizes.length === 0 || availableSizes.includes(row.size))
                .map((row) => {
                  const rowAvailable = isSizeAvailable(row.size);
                  return (
                    <tr
                      key={row.size}
                      className={`border-t border-white/5 transition-colors ${
                        !rowAvailable
                          ? "opacity-35 cursor-not-allowed"
                          : selectedSize === row.size
                          ? "bg-accent/10 cursor-pointer"
                          : "hover:bg-white/5 cursor-pointer"
                      }`}
                      onClick={() => {
                        if (rowAvailable) setSelectedSize(row.size);
                      }}
                    >
                      <td className={`py-2.5 px-3 text-sm font-black ${!rowAvailable ? "line-through text-white/40" : selectedSize === row.size ? "text-accent" : "text-white"}`}>{row.size}</td>
                      <td className="py-2.5 px-3 text-[11px] text-white/60">{row.height}</td>
                      <td className="py-2.5 px-3 text-[11px] text-white/60">{row.weight}</td>
                      <td className="py-2.5 px-3 text-[11px] text-white/60">{row.chest}</td>
                    </tr>
                  );
                })}
            </tbody>
          </table>
        </div>
        <div className="flex items-center justify-center gap-2 mt-4 bg-white/5 rounded-xl p-3 border border-white/10">
          <span className="text-white/60 text-xs font-medium">المقاس المختار:</span>
          <span className="text-accent text-sm font-black">{selectedSize}</span>
        </div>
      </motion.div>
    </motion.div>
  );

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.5 }}
      className="min-h-screen bg-[#0a0a0a] text-white flex flex-col justify-between overflow-x-hidden relative selection:bg-accent selection:text-black select-none"
    >
      {/* ────── DESKTOP LAYOUT (Hidden on mobile) ────── */}
      <div className="hidden lg:flex flex-col relative overflow-hidden h-[100dvh] shrink-0">
        <header className="absolute top-0 left-0 right-0 z-30 flex items-center justify-between px-10 py-6">
          <Image src="/logo.png" alt="Logo" width={150} height={80} className="h-20 w-auto object-contain drop-shadow-2xl" />
          <div className="flex items-center bg-white/10 backdrop-blur-md rounded-full px-5 py-2.5 gap-2.5 border border-white/20 shadow-xl shadow-black/20">
            <Globe2 className="w-4 h-4 text-white/70" />
            <span className="text-white font-black tracking-widest uppercase text-sm" style={{ fontFamily: "var(--font-dm)" }}>
              Livraison 58 Wilayas
            </span>
          </div>
          <div className="w-20" />
        </header>

        <div className="hidden lg:block absolute top-36 left-10 z-20">
          <AnimatePresence mode="wait">
            <motion.span
              key={item.tag + "-d"}
              initial={{ opacity: 0, scale: 0.7, y: -5 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.7, y: 5 }}
              transition={{ type: "spring", stiffness: 400, damping: 22 }}
              className={`inline-block px-4 py-2 rounded-full text-sm font-semibold tracking-wide backdrop-blur-md border ${
                isImportedProduct
                  ? "border-amber-400/40 bg-amber-500/15 text-amber-300 shadow-[0_0_15px_rgba(251,191,36,0.25)]"
                  : "border-white/10 bg-white/5 text-white"
              }`}
              style={{ fontFamily: "var(--font-dm)" }}
            >
              {item.tag}
            </motion.span>
          </AnimatePresence>
        </div>

        <div className="hidden lg:flex absolute left-10 top-1/2 -translate-y-1/2 z-20 max-w-[380px] flex-col">
          <AnimatePresence mode="wait">
            <motion.h1
              key={`d-name-${item.id}`}
              initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -30 }}
              transition={{ duration: 0.35, ease: "easeOut" }}
              className="text-white text-5xl xl:text-6xl leading-[1.05] tracking-tighter uppercase font-black mb-5"
              style={{ fontFamily: "var(--font-heading)" }}
            >
              {item.name.split(" ").map((word, i) => (
                <span key={i} className="block">{word}</span>
              ))}
            </motion.h1>
          </AnimatePresence>
          {item.desc ? (
            <AnimatePresence mode="wait">
              <motion.p
                key={`d-desc-${item.id}`}
                initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -14 }}
                transition={{ duration: 0.3, delay: 0.1 }}
                className="text-white/40 text-sm leading-relaxed mb-6"
                style={{ fontFamily: "var(--font-dm)" }}
              >
                {item.desc}
              </motion.p>
            </AnimatePresence>
          ) : null}

          <div className="grid grid-cols-2 gap-2">
            {trustBadges.map((b, i) => (
              <div key={i} className="flex items-center gap-2 bg-white/5 border border-white/10 rounded-xl p-2.5 backdrop-blur-sm" dir="rtl">
                <div className="text-accent w-5 h-5">
                  <b.icon className="w-full h-full stroke-[1.5]" />
                </div>
                <div>
                  <p className="text-white text-[10px] font-bold">{b.title}</p>
                  <p className="text-white/30 text-[8px]">{b.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="hidden lg:flex absolute inset-0 items-center justify-center z-10 pointer-events-none">
          <AnimatePresence mode="wait">
            <motion.div
              key={item.id + "-d"}
              initial={{ opacity: 0, y: -40, scale: 0.9 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -40, scale: 0.9 }}
              transition={{ type: "spring", stiffness: 260, damping: 20 }}
              className="relative w-[480px] h-[600px] rounded-[2.5rem] overflow-hidden shadow-[0_40px_80px_rgba(0,0,0,0.7)] border border-white/10 bg-white/5 pointer-events-auto"
            >
              <Image src={item.image} alt={item.name} fill sizes="(max-width: 1024px) 100vw, 480px" className="object-cover" priority />
            </motion.div>
          </AnimatePresence>
        </div>

        <div className="hidden lg:flex absolute right-10 top-1/2 -translate-y-1/2 z-20 flex-col gap-10 w-[120px] items-end">
          {hasColorSelector && uniqueColors.length > 1 && (
            <div className="flex flex-col gap-4 items-end">
              <span className="text-white/60 text-xs uppercase tracking-[0.2em] font-bold" style={{ fontFamily: "var(--font-heading)" }}>Color</span>
              {uniqueColors.map((c) => {
                const isActive = item?.colorName === c.name || currentIndex === c.firstIdx;
                return (
                  <motion.button
                    key={c.name}
                    onClick={() => switchTo(c.firstIdx)}
                    whileHover={{ scale: 1.1 }}
                    whileTap={{ scale: 0.9 }}
                    title={c.name}
                    className={`w-8 h-8 rounded-full border-2 transition-all ${isActive ? "border-white scale-110 shadow-[0_0_15px_rgba(255,255,255,0.4)]" : "border-transparent scale-100 opacity-70"}`}
                    style={{ backgroundColor: c.swatch }}
                  />
                );
              })}
            </div>
          )}
          {showSizes && (
            <div className="flex flex-col gap-3 items-end">
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setSizeGuideOpen(true)}
                  className="text-accent text-[9px] font-bold hover:opacity-80 transition-all"
                >
                  <Ruler className="w-4 h-4" />
                </button>
                <span className="text-white/60 text-xs uppercase tracking-[0.2em] font-bold" style={{ fontFamily: "var(--font-heading)" }}>Size</span>
              </div>
              {availableSizes.map((s) => {
                const available = isSizeAvailable(s);
                return (
                  <button
                    key={s}
                    type="button"
                    disabled={!available}
                    onClick={() => available && setSelectedSize(s)}
                    title={available ? s : `${s} - غير متوفر`}
                    className={`w-10 h-10 rounded-xl flex items-center justify-center font-bold text-sm transition-all ${
                      !available
                        ? "bg-white/5 text-white/25 line-through cursor-not-allowed border border-white/5"
                        : selectedSize === s
                        ? "bg-white text-black"
                        : "bg-white/10 text-white hover:bg-white/20"
                    }`}
                    style={{ fontFamily: "var(--font-dm)" }}
                  >
                    {s}
                  </button>
                );
              })}
            </div>
          )}
          <div className="flex flex-col gap-3 items-end">
            <span className="text-white/60 text-xs uppercase tracking-[0.2em] font-bold" style={{ fontFamily: "var(--font-heading)" }}>
              Qty
            </span>
            <button onClick={() => setSelectedQuantity(1)} className={`h-auto px-3 py-2 rounded-xl flex flex-col items-center justify-center transition-all ${selectedQuantity === 1 ? "bg-white text-black" : "bg-white/10 text-white hover:bg-white/20"}`} style={{ fontFamily: "var(--font-dm)" }}>
              <span className="text-xs font-bold">1 pc</span>
              {originalPrice && (
                <span className="text-[9px] line-through opacity-40">{originalPrice.toLocaleString("en")}</span>
              )}
              <span className="text-[10px] font-bold opacity-70">{singlePrice.toLocaleString("en")}</span>
            </button>
            <button onClick={() => setSelectedQuantity(2)} className={`h-auto px-3 py-2 rounded-xl flex flex-col items-center justify-center transition-all relative ${selectedQuantity === 2 ? "bg-gradient-to-r from-amber-400 to-orange-500 text-black shadow-[0_0_15px_rgba(251,191,36,0.4)]" : "bg-white/10 text-white hover:bg-white/20"}`} style={{ fontFamily: "var(--font-dm)" }}>
              <span className="text-xs font-bold flex items-center gap-1">2 pcs <Flame className="w-3 h-3 text-amber-400 inline" /></span>
              <span className="text-[10px] font-bold opacity-70">{effectiveBundlePrice.toLocaleString("en")}</span>
            </button>
            {effectiveTriplePrice && (
            <button onClick={() => setSelectedQuantity(3)} className={`h-auto px-3 py-2 rounded-xl flex flex-col items-center justify-center transition-all relative ${selectedQuantity === 3 ? "bg-gradient-to-r from-red-500 to-orange-600 text-white shadow-[0_0_15px_rgba(239,68,68,0.4)]" : "bg-white/10 text-white hover:bg-white/20"}`} style={{ fontFamily: "var(--font-dm)" }}>
              <span className="text-xs font-bold flex items-center gap-1">3 pcs <Zap className="w-3 h-3 text-orange-400 inline" /></span>
              <span className="text-[10px] font-bold opacity-70">{effectiveTriplePrice.toLocaleString("en")}</span>
            </button>
            )}
          </div>
        </div>

        <div className="hidden lg:flex absolute bottom-0 left-0 right-0 z-20 items-end justify-between px-10 pb-8">
          {showReviews && (
          <div className="max-w-[280px]">
            <div className="flex items-center gap-1 mb-1.5">
              {[1, 2, 3, 4, 5].map((s) => (
                <svg key={s} width="14" height="14" viewBox="0 0 24 24" fill="#fbbf24"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87L18.18 22 12 18.56 5.82 22 7 14.14 2 9.27l6.91-1.01z" /></svg>
              ))}
              <span className="text-white/50 text-xs ml-1" style={{ fontFamily: "var(--font-dm)" }}>4.9</span>
            </div>
            <AnimatePresence mode="wait">
              <motion.p key={`d-rev-${item.id}`} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.3 }} className="text-white/35 text-xs italic leading-relaxed flex items-center gap-1.5" style={{ fontFamily: "var(--font-dm)" }} dir="rtl">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400/70 shrink-0 inline" />
                <span>{"منتج ممتاز، جودة عالية ومقاسات مضبوطة. خدمة التوصيل في المستوى"}</span>
              </motion.p>
            </AnimatePresence>
          </div>
          )}

          <div className="flex flex-col items-center gap-3">
            <AnimatePresence mode="wait">
              <motion.div key={`d-price-${item.id}-${selectedQuantity}`} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -12 }} transition={{ duration: 0.3 }} className="flex flex-col items-center">
                {selectedQuantity === 1 && originalPrice && (
                  <span className="text-white/40 text-sm line-through" style={{ fontFamily: "var(--font-dm)" }}>{originalPrice.toLocaleString("en")} DA</span>
                )}
                {selectedQuantity === 2 && (
                  <span className="text-white/40 text-sm line-through" style={{ fontFamily: "var(--font-dm)" }}>{(singlePrice * 2).toLocaleString("en")} DA</span>
                )}
                {selectedQuantity === 3 && effectiveTriplePrice && (
                  <span className="text-white/40 text-sm line-through" style={{ fontFamily: "var(--font-dm)" }}>{(singlePrice * 3).toLocaleString("en")} DA</span>
                )}
                <span className="text-white text-3xl font-bold tracking-tight" style={{ fontFamily: "var(--font-heading)" }}>
                  {productPrice.toLocaleString("en")} DA
                </span>
                {selectedQuantity === 2 && (
                  <span className="text-amber-400 text-xs font-bold mt-0.5 flex items-center gap-1" style={{ fontFamily: "var(--font-dm)" }}>
                    <Tag className="w-3 h-3" />
                    وفّر {((singlePrice * 2) - effectiveBundlePrice).toLocaleString("en")} DA
                  </span>
                )}
                {selectedQuantity === 3 && effectiveTriplePrice && (
                  <span className="text-amber-400 text-xs font-bold mt-0.5 flex items-center gap-1" style={{ fontFamily: "var(--font-dm)" }}>
                    <Sparkles className="w-3 h-3" />
                    وفّر {((singlePrice * 3) - effectiveTriplePrice).toLocaleString("en")} DA
                  </span>
                )}
              </motion.div>
            </AnimatePresence>
            <div className="flex items-center gap-3">
              <motion.button whileHover={{ scale: 1.1 }} whileTap={{ scale: 0.9 }} onClick={() => navigate(-1)} className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center transition-colors">
                <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round"><path d="M10 3L5 8L10 13" /></svg>
              </motion.button>
              <span className="text-white/50 text-xs tabular-nums" style={{ fontFamily: "var(--font-dm)" }}>{currentIndex + 1} / {variants.length}</span>
              <motion.button whileHover={{ scale: 1.1 }} whileTap={{ scale: 0.9 }} onClick={() => navigate(1)} className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center transition-colors">
                <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round"><path d="M6 3L11 8L6 13" /></svg>
              </motion.button>
            </div>
          </div>

          <div className="relative">
            <AnimatePresence mode="wait">
              <motion.form
                initial={{ opacity: 0, scale: 0.9, y: 20 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                className="absolute bottom-0 right-0 w-[400px] flex flex-col gap-3 bg-white/10 p-6 rounded-[2rem] backdrop-blur-2xl border border-white/20 shadow-[0_30px_60px_rgba(0,0,0,0.6)] z-50 overflow-hidden"
                style={{ fontFamily: "var(--font-dm)", direction: "rtl" }}
                onSubmit={handleOrderSubmit}
              >
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 to-transparent z-[-1]" />
                <h3 className="text-white font-black tracking-tight text-2xl mb-1 relative z-10" style={{ fontFamily: "var(--font-heading)" }}>تأكيد الطلبية</h3>
                
                <QualityBanner />

                <input required name="name" placeholder="الاسم الكامل" onChange={(e) => { formNameRef.current = e.target.value; }} className="bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white placeholder-white/40 focus:outline-none focus:border-white/50 transition-colors text-base relative z-10" />
                <input required type="tel" name="phone" placeholder="رقم الهاتف" pattern="[0-9]{10,}" minLength={10} title="يرجى إدخال رقم هاتف لا يقل عن 10 أرقام" onChange={(e) => { const val = e.target.value.replace(/\D/g, ''); e.target.value = val; formPhoneRef.current = val; }} className="bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white placeholder-white/40 focus:outline-none focus:border-white/50 transition-colors text-right text-base relative z-10" dir="ltr" />
                <div className="flex gap-2 relative z-10">
                  <select required value={selectedWilaya} onChange={(e) => { setSelectedWilaya(e.target.value); setSelectedCommune(""); if (!hasTrackedAddToCart) { setHasTrackedAddToCart(true); sendEvent('AddToCart', { value: productPrice, currency: 'DZD', contentIds: [String(productId ?? productSlug ?? item.id)], contentName: productName ?? item.name, contentCategory: productCategory ?? item.productType, contentType: 'product' }); sendTiktokEvent('AddToCart', { value: productPrice, currency: 'DZD', contentIds: [String(productId ?? productSlug ?? item.id)], contentName: productName ?? item.name, contentCategory: productCategory ?? item.productType, contentType: 'product' }); } }} className="w-[45%] bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-white/50 transition-colors appearance-none cursor-pointer text-base">
                    <option value="" disabled className="text-black">1. الولاية</option>
                    {algeriaData.wilayas.map((w: { wilaya_id: string; wilaya_name_latin: string }) => (
                      <option key={w.wilaya_id} value={w.wilaya_id} className="text-black text-left" dir="ltr">{w.wilaya_id} - {w.wilaya_name_latin}</option>
                    ))}
                  </select>
                  <select required value={selectedCommune} onChange={(e) => setSelectedCommune(e.target.value)} disabled={!selectedWilaya} className="w-[55%] bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-white/50 transition-colors appearance-none disabled:opacity-50 cursor-pointer text-base">
                    <option value="" disabled className="text-black">2. البلدية</option>
                    {communesForWilaya.map((c: { commune_id: number; commune_name_latin: string }) => (
                      <option key={c.commune_id} value={c.commune_name_latin} className="text-black text-left" dir="ltr">{c.commune_name_latin}</option>
                    ))}
                  </select>
                </div>

                <AnimatePresence>
                  {selectedWilaya && (
                    <motion.div
                      initial={{ opacity: 0, height: 0, y: -6 }}
                      animate={{ opacity: 1, height: "auto", y: 0 }}
                      exit={{ opacity: 0, height: 0, y: -6 }}
                      transition={{ duration: 0.25, ease: "easeOut" }}
                      className="overflow-hidden w-full"
                    >
                      <DeliveryOptionSelector />
                    </motion.div>
                  )}
                </AnimatePresence>

                <div className="bg-white/5 border border-white/10 rounded-xl p-4 flex flex-col gap-2 mt-1 font-sans relative z-10">
                  <div className="flex justify-between text-white/70 text-sm">
                    <span>
                      المجموع ({selectedQuantity} {selectedQuantity === 1 ? "قطعة" : "قطع"}
                      {showSizes && selectedSize ? ` - المقاس: ${selectedSize}` : ""})
                    </span>
                    <span dir="ltr">{productPrice.toLocaleString("en")} DA</span>
                  </div>
                  <div className="flex justify-between text-white/70 text-sm">
                    <span className="flex items-center gap-1.5">
                      {deliveryType === "stopdesk" ? <Building2 className="w-3.5 h-3.5 text-white/70" /> : <Home className="w-3.5 h-3.5 text-white/70" />}
                      <span>التوصيل ({deliveryType === "stopdesk" ? "استلام من المكتب" : "توصيل للمنزل"})</span>
                    </span>
                    <span className="text-white font-medium" dir="ltr">{selectedWilaya ? `${deliveryPrice} DA` : "---"}</span>
                  </div>
                  <div className="h-[1px] w-full bg-white/10 my-1" />
                  <div className="flex justify-between text-white text-lg font-black">
                    <span>السعر النهائي</span>
                    <span dir="ltr">{selectedWilaya ? `${totalPrice.toLocaleString("en")} DA` : "---"}</span>
                  </div>
                </div>

                <div className="flex gap-3 mt-3 font-sans relative z-10 w-full flex-col" dir="ltr">
                  <button disabled={isSubmitting || orderSuccess} type="submit" className="w-full py-4 rounded-xl bg-white text-black font-black uppercase text-sm tracking-wider hover:bg-white/90 transition-transform active:scale-[0.98] shadow-[0_0_20px_rgba(255,255,255,0.3)] cursor-pointer disabled:opacity-75 disabled:scale-100 flex items-center justify-center gap-2">
                    {isSubmitting ? (
                      "جاري الإرسال..."
                    ) : orderSuccess ? (
                      <span className="flex items-center gap-1.5"><Check className="w-4 h-4 text-emerald-600" /> تم الطلب بنجاح</span>
                    ) : (
                      "تأكيد الطلب"
                    )}
                  </button>
                  {orderError && (
                    <div className="w-full text-center py-2 px-3 rounded-xl bg-red-500/10 border border-red-500/20">
                      <p className="text-xs font-bold text-red-400" dir="rtl">{orderError}</p>
                    </div>
                  )}
                </div>
              </motion.form>
            </AnimatePresence>
          </div>
        </div>
      </div>

      {isChineseJacketProduct && (
        <div className="hidden lg:flex flex-col items-center justify-center w-full py-12 px-10 bg-black/40 border-t border-white/10 shrink-0">
          <div className="max-w-4xl w-full rounded-3xl overflow-hidden border border-white/15 shadow-[0_20px_50px_rgba(0,0,0,0.8)]">
            <Image
              src="/products/chinese-jacket-comparison.jpg"
              alt="لماذا نسختنا هي الأفضل؟ مقارنة بين النسخة الأصلية استيراد والنسخة المحلية"
              width={1200}
              height={780}
              className="w-full h-auto object-contain"
              priority
            />
          </div>
        </div>
      )}

      {showReviews && (
        <div className="hidden lg:block w-full bg-black/20 backdrop-blur-3xl shrink-0 border-t border-white/5">
          <Reviews />
          <SizeGuide productName={item.name || productName} />
        </div>
      )}

      <div className="flex flex-col lg:hidden flex-1 px-4 pt-3 pb-6 gap-4 overflow-y-auto no-scrollbar">
        <div className="flex items-center justify-between w-full flex-shrink-0 py-1">
          <button onClick={() => router.back()} className="w-8 h-8 rounded-full bg-white/10 backdrop-blur-sm border border-white/10 flex items-center justify-center text-white/70 active:scale-95 transition-all">
            <ArrowLeft className="w-4 h-4" />
          </button>
          <Image src="/logo.png" alt="Logo" width={100} height={24} className="h-6 max-w-[100px] w-auto object-contain" />
          <div className="w-8" />
        </div>

        <div className="relative w-full aspect-[4/5] rounded-3xl overflow-hidden bg-white/5 border border-white/10 shadow-[0_20px_50px_rgba(0,0,0,0.5)] flex-shrink-0 z-40">
          <AnimatePresence mode="wait">
            <motion.div
              key={item.id}
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              transition={{ type: "spring", stiffness: 300, damping: 25 }}
              drag="x"
              dragConstraints={{ left: 0, right: 0 }}
              dragElastic={0.8}
              onDragEnd={(_e, { offset, velocity }) => {
                const swipePower = Math.abs(offset.x) * velocity.x;
                if (swipePower < -5000 || offset.x < -100) navigate(1);
                else if (swipePower > 5000 || offset.x > 100) navigate(-1);
              }}
              className="relative w-full h-full"
            >
              <Image src={item.image} alt={item.name} fill sizes="(max-width: 1024px) 100vw, 480px" className="object-cover pointer-events-none" priority />
            </motion.div>
          </AnimatePresence>

          <div className="absolute top-3 left-3 flex flex-col gap-2 pointer-events-none z-50">
            <div className="bg-white/90 backdrop-blur-md rounded-full px-2.5 py-1.5 flex items-center gap-1.5 shadow-md">
              <Globe2 className="w-3.5 h-3.5 text-black" />
              <span className="text-black font-black tracking-wider uppercase text-[9px]" style={{ fontFamily: "var(--font-dm)" }}>
                Livraison 58 Wilayas
              </span>
            </div>
            <div className={`backdrop-blur-md rounded-full px-3 py-1.5 border w-fit ${
              isImportedProduct
                ? "bg-amber-950/80 border-amber-400/40 shadow-[0_0_10px_rgba(251,191,36,0.3)]"
                : "bg-black/80 border-white/10"
            }`}>
              <span className={`font-bold tracking-widest uppercase text-[9px] ${
                isImportedProduct ? "text-amber-300" : "text-white"
              }`} style={{ fontFamily: "var(--font-dm)" }}>
                {item.tag}
              </span>
            </div>
          </div>

          <div className="absolute bottom-3 left-0 right-0 flex justify-center gap-1.5 z-50 pointer-events-none">
            {variants.map((_, i) => (
              <div key={i} className={`h-1.5 rounded-full transition-all duration-300 ${i === currentIndex ? "w-5 bg-white shadow-[0_0_10px_rgba(255,255,255,0.5)]" : "w-1.5 bg-white/30"}`} />
            ))}
          </div>
        </div>

        <div className="flex flex-col flex-1 justify-between gap-4 mt-1">
          <div className="flex justify-between items-start z-30">
            <div className="flex flex-col">
              <AnimatePresence mode="wait">
                <motion.h1
                  key={`m-title-${item.id}`}
                  initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -5 }}
                  className="text-white text-[1.7rem] sm:text-4xl font-black uppercase leading-[1.05] tracking-tighter w-[180px]"
                  style={{ fontFamily: "var(--font-heading)" }}
                >
                  {item.name}
                </motion.h1>
              </AnimatePresence>

              {showReviews && (
              <div className="flex items-center gap-1.5 mt-1.5">
                <div className="flex items-center gap-0.5">
                  {[1, 2, 3, 4, 5].map((s) => (
                    <Star key={s} className="w-3 h-3 fill-amber-400 text-amber-400" />
                  ))}
                </div>
                <span className="text-white/40 text-[10px] ml-1 font-medium" style={{ fontFamily: "var(--font-dm)" }}>4.8 (120+ avis)</span>
              </div>
              )}
            </div>

            <AnimatePresence mode="wait">
              <motion.div
                key={`m-price-${item.id}-${selectedQuantity}`}
                initial={{ opacity: 0, x: 5 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -5 }}
                className="flex flex-col items-end pt-1"
              >
                {selectedQuantity === 1 && originalPrice && (
                  <span className="text-white/40 text-[0.85rem] line-through" style={{ fontFamily: "var(--font-dm)" }}>{originalPrice.toLocaleString("en")} DA</span>
                )}
                {selectedQuantity === 2 && (
                  <span className="text-white/40 text-[0.85rem] line-through" style={{ fontFamily: "var(--font-dm)" }}>{(singlePrice * 2).toLocaleString("en")} DA</span>
                )}
                {selectedQuantity === 3 && triplePrice && (
                  <span className="text-white/40 text-[0.85rem] line-through" style={{ fontFamily: "var(--font-dm)" }}>{(singlePrice * 3).toLocaleString("en")} DA</span>
                )}
                <span className="text-white text-[1.6rem] font-bold tracking-tight whitespace-nowrap" style={{ fontFamily: "var(--font-heading)" }}>
                  {productPrice.toLocaleString("en")} DA
                </span>
                {selectedQuantity === 2 && (
                  <span className="text-amber-400 text-[10px] font-bold tracking-wide flex items-center gap-1" style={{ fontFamily: "var(--font-dm)" }}>
                    <Tag className="w-2.5 h-2.5" />
                    وفّر {(singlePrice * 2 - effectiveBundlePrice).toLocaleString("en")} DA!
                  </span>
                )}
                {selectedQuantity === 3 && effectiveTriplePrice && (
                  <span className="text-amber-400 text-[10px] font-bold tracking-wide flex items-center gap-1" style={{ fontFamily: "var(--font-dm)" }}>
                    <Sparkles className="w-2.5 h-2.5" />
                    وفّر {(singlePrice * 3 - effectiveTriplePrice).toLocaleString("en")} DA!
                  </span>
                )}
                
                <div className="flex flex-col items-end gap-1 mt-1.5" dir="rtl">
                  <span className="text-white/60 text-[9px] font-medium flex items-center gap-1"><Eye className="w-3 h-3" /> تأكد من طلبك قبل الدفع</span>
                </div>
              </motion.div>
            </AnimatePresence>
          </div>

          <div className="flex flex-col gap-3">
            {hasColorSelector && uniqueColors.length > 1 && (
              <div className="flex justify-between items-center bg-white/5 border border-white/10 rounded-[1.2rem] p-3.5 shadow-inner backdrop-blur-sm">
                <span className="text-white/60 text-[11px] uppercase tracking-widest font-bold font-dm">Color: <span className="text-white ml-1 font-black">{item.colorName}</span></span>
                <div className="flex gap-2.5">
                  {uniqueColors.map((c) => {
                    const isActive = item?.colorName === c.name || currentIndex === c.firstIdx;
                    return (
                      <button
                        key={c.name}
                        type="button"
                        onClick={() => switchTo(c.firstIdx)}
                        title={c.name}
                        className={`w-7 h-7 rounded-full transition-all duration-300 border-2 ${isActive ? "border-white scale-110 shadow-[0_0_15px_rgba(255,255,255,0.4)]" : "border-transparent scale-95 opacity-80"}`}
                        style={{ backgroundColor: c.swatch }}
                      />
                    );
                  })}
                </div>
              </div>
            )}

            {showSizes && (
              <div className="flex justify-between items-center bg-white/5 border border-white/10 rounded-[1.2rem] p-3.5 shadow-inner backdrop-blur-sm">
                <div className="flex items-center gap-2">
                  <span className="text-white/60 text-[11px] uppercase tracking-widest font-bold font-dm">Size</span>
                  <button
                    type="button"
                    onClick={() => setSizeGuideOpen(true)}
                    className="flex items-center gap-1 text-accent text-[10px] font-bold hover:text-accent/80 transition-colors"
                  >
                    <Ruler className="w-3.5 h-3.5" />
                    <span className="underline underline-offset-2">دليل المقاسات</span>
                  </button>
                </div>
                <div className="flex gap-2">
                  {availableSizes.map((s) => {
                    const available = isSizeAvailable(s);
                    return (
                      <button
                        key={s}
                        type="button"
                        disabled={!available}
                        onClick={() => available && setSelectedSize(s)}
                        title={available ? s : `${s} - غير متوفر`}
                        className={`w-10 h-10 rounded-xl flex items-center justify-center text-[13px] font-black transition-all duration-300 ${
                          !available
                            ? "bg-white/5 text-white/25 line-through cursor-not-allowed border border-white/5"
                            : selectedSize === s
                            ? "bg-white text-black shadow-[0_0_15px_rgba(255,255,255,0.2)]"
                            : "bg-white/10 text-white"
                        }`}
                        style={{ fontFamily: "var(--font-dm)" }}
                      >
                        {s}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="flex flex-col gap-2">
              <span className="text-white/60 text-[11px] uppercase tracking-widest font-bold font-dm px-1">الكمية</span>
              <div className="flex gap-2">
                <button type="button" onClick={() => setSelectedQuantity(1)} className={`flex-1 flex flex-col items-center justify-center gap-0.5 rounded-[1.2rem] p-3 transition-all duration-300 border relative overflow-hidden ${selectedQuantity === 1 ? "bg-white text-black border-white shadow-[0_0_20px_rgba(255,255,255,0.2)]" : "bg-white/5 text-white border-white/10"}`}>
                  {originalPrice && (
                    <span className="absolute -top-0 -right-0 bg-red-500 text-white text-[8px] font-black px-1.5 py-0.5 rounded-bl-lg rounded-tr-[1.1rem]">
                      PROMO
                    </span>
                  )}
                  <span className="text-[13px] font-black" style={{ fontFamily: "var(--font-dm)" }}>1 قطعة</span>
                  {originalPrice && (
                    <span className={`text-[11px] line-through font-bold ${selectedQuantity === 1 ? "text-black/50" : "text-white/40"}`} style={{ fontFamily: "var(--font-dm)" }}>
                      {originalPrice.toLocaleString("en")} DA
                    </span>
                  )}
                  <span className="text-[15px] font-black" style={{ fontFamily: "var(--font-heading)" }}>{singlePrice.toLocaleString("en")} DA</span>
                </button>
                <button type="button" onClick={() => setSelectedQuantity(2)} className={`flex-1 flex flex-col items-center justify-center gap-0.5 rounded-[1.2rem] p-3 transition-all duration-300 border relative overflow-hidden ${selectedQuantity === 2 ? "bg-gradient-to-r from-amber-400 to-orange-500 text-black border-amber-400 shadow-[0_0_25px_rgba(251,191,36,0.4)]" : "bg-white/5 text-white border-white/10"}`}>
                  <span className="absolute -top-0 -right-0 bg-red-500 text-white text-[8px] font-black px-1.5 py-0.5 rounded-bl-lg rounded-tr-[1.1rem]">PROMO</span>
                  <span className="text-[13px] font-black flex items-center gap-1" style={{ fontFamily: "var(--font-dm)" }}>2 قطع <Flame className="w-3 h-3 text-amber-400 inline" /></span>
                  <span className="text-[15px] font-black" style={{ fontFamily: "var(--font-heading)" }}>{effectiveBundlePrice.toLocaleString("en")} DA</span>
                  <span className={`text-[9px] font-bold flex items-center gap-0.5 ${selectedQuantity === 2 ? "text-black/60" : "text-amber-400"}`} style={{ fontFamily: "var(--font-dm)" }}>
                    <Tag className="w-2.5 h-2.5 inline" />
                    وفّر {((singlePrice * 2) - effectiveBundlePrice).toLocaleString("en")} دج!
                  </span>
                </button>
                {effectiveTriplePrice && (
                <button type="button" onClick={() => setSelectedQuantity(3)} className={`flex-1 flex flex-col items-center justify-center gap-0.5 rounded-[1.2rem] p-3 transition-all duration-300 border relative overflow-hidden ${selectedQuantity === 3 ? "bg-gradient-to-r from-red-500 to-orange-600 text-white border-red-500 shadow-[0_0_25px_rgba(239,68,68,0.4)]" : "bg-white/5 text-white border-white/10"}`}>
                  <span className="absolute -top-0 -right-0 bg-emerald-500 text-white text-[8px] font-black px-1.5 py-0.5 rounded-bl-lg rounded-tr-[1.1rem]">BEST</span>
                  <span className="text-[13px] font-black flex items-center gap-1" style={{ fontFamily: "var(--font-dm)" }}>3 قطع <Zap className="w-3 h-3 text-orange-400 inline" /></span>
                  <span className="text-[15px] font-black" style={{ fontFamily: "var(--font-heading)" }}>{effectiveTriplePrice.toLocaleString("en")} DA</span>
                  <span className={`text-[9px] font-bold flex items-center gap-0.5 ${selectedQuantity === 3 ? "text-white/70" : "text-emerald-400"}`} style={{ fontFamily: "var(--font-dm)" }}>
                    <Tag className="w-2.5 h-2.5 inline" />
                    وفّر {((singlePrice * 3) - effectiveTriplePrice).toLocaleString("en")} دج!
                  </span>
                </button>
                )}
              </div>
            </div>

            <motion.form
              id="order-form"
              ref={formRef}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="flex flex-col gap-3 font-sans"
              style={{ direction: "rtl" }}
              onSubmit={handleOrderSubmit}
            >
              <div className="bg-white/10 p-5 rounded-3xl backdrop-blur-xl border border-white/10 mt-1 shadow-2xl flex flex-col gap-3">
                <QualityBanner isMobile />
                <input required name="name" placeholder="الاسم الكامل" onChange={(e) => { formNameRef.current = e.target.value; }} className="bg-white/5 border border-white/10 rounded-xl px-4 py-2.5 text-[15px] text-white placeholder-white/40 focus:outline-none focus:border-white/40 transition-colors" />
                <input required type="tel" name="phone" placeholder="رقم الهاتف" pattern="[0-9]{10,}" minLength={10} title="يرجى إدخال رقم هاتف لا يقل عن 10 أرقام" onChange={(e) => { const val = e.target.value.replace(/\D/g, ''); e.target.value = val; formPhoneRef.current = val; }} className="bg-white/5 border border-white/10 rounded-xl px-4 py-2.5 text-[15px] text-white placeholder-white/40 focus:outline-none focus:border-white/40 transition-colors text-right" dir="ltr" />
                <div className="flex flex-col gap-2">
                  <select required value={selectedWilaya} onChange={(e) => { setSelectedWilaya(e.target.value); setSelectedCommune(""); if (!hasTrackedAddToCart) { setHasTrackedAddToCart(true); sendEvent('AddToCart', { value: productPrice, currency: 'DZD', contentIds: [String(productId ?? productSlug ?? item.id)], contentName: productName ?? item.name, contentCategory: productCategory ?? item.productType, contentType: 'product' }); sendTiktokEvent('AddToCart', { value: productPrice, currency: 'DZD', contentIds: [String(productId ?? productSlug ?? item.id)], contentName: productName ?? item.name, contentCategory: productCategory ?? item.productType, contentType: 'product' }); } }} className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-2.5 text-[15px] text-white focus:outline-none focus:border-white/40 transition-colors appearance-none">
                    <option value="" disabled className="text-black">اختر الولاية</option>
                    {algeriaData.wilayas.map((w: { wilaya_id: string; wilaya_name_latin: string }) => (
                      <option key={w.wilaya_id} value={w.wilaya_id} className="text-black text-left" dir="ltr">{w.wilaya_id} - {w.wilaya_name_latin}</option>
                    ))}
                  </select>
                  <select required value={selectedCommune} onChange={(e) => setSelectedCommune(e.target.value)} disabled={!selectedWilaya} className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-2.5 text-[15px] text-white focus:outline-none focus:border-white/40 transition-colors appearance-none disabled:opacity-50">
                    <option value="" disabled className="text-black">البلدية</option>
                    {communesForWilaya.map((c: { commune_id: number; commune_name_latin: string }) => (
                      <option key={c.commune_id} value={c.commune_name_latin} className="text-black text-left" dir="ltr">{c.commune_name_latin}</option>
                    ))}
                  </select>
                </div>

                <AnimatePresence>
                  {selectedWilaya && (
                    <motion.div
                      initial={{ opacity: 0, height: 0, y: -6 }}
                      animate={{ opacity: 1, height: "auto", y: 0 }}
                      exit={{ opacity: 0, height: 0, y: -6 }}
                      transition={{ duration: 0.25, ease: "easeOut" }}
                      className="overflow-hidden w-full"
                    >
                      <DeliveryOptionSelector />
                    </motion.div>
                  )}
                </AnimatePresence>

                <div className="bg-white/5 border border-white/10 rounded-xl p-3 flex flex-col gap-1 mt-1 font-sans">
                  <div className="flex justify-between text-white/70 text-xs">
                    <span>
                      المجموع ({selectedQuantity} {selectedQuantity === 1 ? "قطعة" : "قطع"}
                      {showSizes && selectedSize ? ` - المقاس: ${selectedSize}` : ""})
                    </span>
                    <span dir="ltr">{productPrice.toLocaleString("en")} DA</span>
                  </div>
                  <div className="flex justify-between text-white/70 text-xs">
                    <span className="flex items-center gap-1.5">
                      {deliveryType === "stopdesk" ? <Building2 className="w-3.5 h-3.5 text-white/70" /> : <Home className="w-3.5 h-3.5 text-white/70" />}
                      <span>التوصيل ({deliveryType === "stopdesk" ? "استلام من المكتب" : "توصيل للمنزل"})</span>
                    </span>
                    <span className="text-white font-medium" dir="ltr">{selectedWilaya ? `${deliveryPrice} DA` : "---"}</span>
                  </div>
                  <div className="h-[1px] w-full bg-white/10 my-1" />
                  <div className="flex justify-between text-white text-sm font-bold">
                    <span>السعر النهائي</span>
                    <span dir="ltr">{selectedWilaya ? `${totalPrice.toLocaleString("en")} DA` : "---"}</span>
                  </div>
                </div>

                <button disabled={isSubmitting || orderSuccess} type="submit" className="w-full py-4 mt-2 rounded-[1.2rem] bg-white text-black font-black uppercase text-[15px] tracking-tight shadow-[0_10px_40px_rgba(255,255,255,0.3)] active:scale-[0.98] transition-transform flex justify-center items-center gap-2 cursor-pointer disabled:opacity-75 disabled:scale-100">
                  {isSubmitting ? (
                    "جاري الإرسال..."
                  ) : orderSuccess ? (
                    <span className="flex items-center gap-1.5"><Check className="w-4 h-4 text-emerald-600" /> تم الطلب بنجاح</span>
                  ) : (
                    "تأكيد الطلب"
                  )}
                </button>
                {orderError && (
                  <div className="w-full text-center py-2 px-3 mt-2 rounded-xl bg-red-500/10 border border-red-500/20">
                    <p className="text-xs font-bold text-red-400" dir="rtl">{orderError}</p>
                  </div>
                )}
              </div>
            </motion.form>

            {isChineseJacketProduct && (
              <div className="w-full rounded-3xl overflow-hidden border border-white/15 shadow-2xl bg-black/40 my-2">
                <Image
                  src="/products/chinese-jacket-comparison.jpg"
                  alt="لماذا نسختنا هي الأفضل؟ مقارنة بين النسخة الأصلية استيراد والنسخة المحلية"
                  width={1000}
                  height={650}
                  className="w-full h-auto object-contain rounded-3xl"
                  priority
                />
              </div>
            )}

            <TrustBadgesRow compact />
          </div>

          {showReviews && (
            <div className="-mx-4 pb-12 mt-4">
              <Reviews />
              <SizeGuide productName={item.name || productName} />
            </div>
          )}
        </div>
      </div>

      <AnimatePresence>
        {!isFormInView && (
          <motion.div
            initial={{ opacity: 0, y: 50 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 50 }}
            className="lg:hidden fixed bottom-4 left-4 right-4 z-[60]"
          >
            <button
              onClick={() => {
                const form = document.getElementById('order-form');
                if (form) {
                  form.scrollIntoView({ behavior: 'smooth' });
                  setTimeout(() => {
                    const nameInput = form.querySelector('input[name="name"]') as HTMLInputElement;
                    if (nameInput) nameInput.focus();
                  }, 500);
                }
              }}
              className="w-full py-4 rounded-[1.2rem] bg-gradient-to-r from-accent to-accent-hover text-black font-black uppercase text-[15px] tracking-tight shadow-[0_10px_40px_rgba(212,165,116,0.4)] active:scale-[0.98] transition-transform flex items-center justify-center gap-2"
              dir="rtl"
            >
              أطلب الآن وادفع عند الاستلام
              <Truck className="w-5 h-5" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showUpsellModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[95] flex items-center justify-center p-4 overflow-y-auto no-scrollbar"
          >
            <div
              className="absolute inset-0 bg-black/80 backdrop-blur-md"
              onClick={() => executeUpsellDecision(false)}
            />

            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 15 }}
              transition={{ type: "spring", stiffness: 350, damping: 25 }}
              className="relative z-10 bg-[#161618] border border-white/15 rounded-3xl w-full max-w-sm p-5 shadow-2xl flex flex-col items-center my-auto"
              onClick={(e) => e.stopPropagation()}
              dir="rtl"
            >
              <div className="bg-amber-400/10 border border-amber-400/30 text-amber-400 text-xs font-extrabold px-3 py-1 rounded-full mb-2 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" />
                <span>{upsellBadgeText}</span>
              </div>

              <h3 className="text-white text-lg font-black text-center mb-1.5" style={{ fontFamily: "var(--font-heading)" }}>
                {upsellTitleText}
              </h3>

              {/* Exclusive offer note for ordering the ensemble */}
              <div className="bg-gradient-to-r from-amber-500/20 via-amber-400/10 to-amber-500/20 border border-amber-400/30 rounded-2xl p-2.5 mb-2 w-full text-center shadow-inner">
                <p className="text-amber-300 font-bold text-xs leading-relaxed flex items-center justify-center gap-1.5" style={{ fontFamily: "var(--font-dm)" }}>
                  <Sparkles className="w-4 h-4 text-amber-400 shrink-0" />
                  <span>لأنك قمت بطلب هذا الطقم، نهديك هذا العرض الحصري بأفضل وأقل سعر على الإطلاق!</span>
                </p>
              </div>
              
              <div className="flex items-center justify-center gap-3 my-1.5 bg-white/5 border border-white/10 rounded-xl px-4 py-2 w-full">
                <span className="text-white/40 text-xs line-through font-bold">
                  {upsellOriginalPriceText}
                </span>
                <span className="text-amber-400 text-xl font-black" style={{ fontFamily: "var(--font-heading)" }}>
                  {effectiveUpsellPrice.toLocaleString("en")} DA
                </span>
                <span className="bg-red-500/20 text-red-400 text-[10px] font-bold px-2 py-0.5 rounded-md border border-red-500/30">
                  {upsellSavingsText}
                </span>
              </div>

              <div className="relative w-full aspect-[4/3] rounded-xl overflow-hidden bg-black/40 border border-white/10 mb-4 group cursor-pointer" onClick={() => setUpsellImgIdx((prev) => (prev + 1) % upsellImages.length)}>
                <Image
                  src={upsellImages[upsellImgIdx % upsellImages.length]}
                  alt={upsellItemLabel}
                  fill
                  sizes="(max-width: 640px) 100vw, 360px"
                  className="object-cover"
                />
                
                {upsellImages.length > 1 && (
                  <button
                    type="button"
                    onClick={(e) => { e.stopPropagation(); setUpsellImgIdx((prev) => (prev + 1) % upsellImages.length); }}
                    className="absolute bottom-2 left-2 bg-black/70 backdrop-blur-sm text-white/80 text-[10px] px-2.5 py-1 rounded-md border border-white/10 flex items-center gap-1 hover:text-white"
                  >
                    <RotateCw className="w-3 h-3 text-white/80" />
                    <span>صورة {(upsellImgIdx % upsellImages.length) + 1}/{upsellImages.length}</span>
                  </button>
                )}
              </div>

              <div className="flex flex-col items-center gap-1.5 mb-4 text-white/70 text-xs font-dm">
                <span className="flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  توصيل مجاني مع نفس الطرد
                </span>
                <span className="flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  الدفع عند الاستلام مع إمكانية فتح الطرد قبل الدفع
                </span>
              </div>

              <div className="w-full space-y-2">
                <button
                  type="button"
                  onClick={() => executeUpsellDecision(true)}
                  disabled={isSubmitting}
                  className="w-full py-3.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black font-black text-sm tracking-wide shadow-lg shadow-emerald-500/25 active:scale-[0.98] transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-70"
                  style={{ fontFamily: "var(--font-heading)" }}
                >
                  <ShoppingBag className="w-4 h-4" />
                  <span>{isSubmitting ? "جاري الإضافة..." : upsellYesButtonText}</span>
                </button>

                <button
                  type="button"
                  onClick={() => executeUpsellDecision(false)}
                  disabled={isSubmitting}
                  className="w-full py-3 rounded-xl bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/30 text-xs font-bold transition-all cursor-pointer text-center flex items-center justify-center gap-1.5 active:scale-[0.98] disabled:opacity-70"
                  style={{ fontFamily: "var(--font-dm)" }}
                >
                  <X className="w-3.5 h-3.5" />
                  <span>{upsellNoButtonText}</span>
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {sizeGuideOpen && <SizeRecommender onClose={() => setSizeGuideOpen(false)} />}
      </AnimatePresence>

      <AnimatePresence>
        {orderSuccess && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.3 }} className="fixed inset-0 z-[100] flex items-center justify-center p-4" onClick={() => setOrderSuccess(false)}>
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 bg-black/70 backdrop-blur-md" />

            {Array.from({ length: 20 }).map((_, i) => (
              <motion.div key={i} initial={{ opacity: 0, scale: 0, x: 0, y: 0 }} animate={{ opacity: [0, 1, 1, 0], scale: [0, 1, 1, 0.5], x: (Math.random() - 0.5) * 400, y: (Math.random() - 0.5) * 600 - 100 }} transition={{ duration: 2 + Math.random() * 1.5, delay: Math.random() * 0.5, ease: "easeOut" }} className="absolute pointer-events-none" style={{ width: 6 + Math.random() * 10, height: 6 + Math.random() * 10, borderRadius: Math.random() > 0.5 ? "50%" : "2px", backgroundColor: ["#fbbf24", "#34d399", "#60a5fa", "#f472b6", "#a78bfa", "#fb923c"][Math.floor(Math.random() * 6)], rotate: Math.random() * 360 }} />
            ))}

            <motion.div initial={{ opacity: 0, scale: 0.7, y: 40 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.8, y: 20 }} transition={{ type: "spring", stiffness: 300, damping: 22, delay: 0.1 }} className="relative z-10 bg-white rounded-[2.5rem] w-full max-w-sm p-8 flex flex-col items-center text-center shadow-[0_40px_100px_rgba(0,0,0,0.5)] overflow-hidden" onClick={(e) => e.stopPropagation()}>
              <div className="absolute -top-20 -right-20 w-40 h-40 bg-green-200 rounded-full blur-3xl opacity-50" />
              <div className="absolute -bottom-20 -left-20 w-40 h-40 bg-blue-200 rounded-full blur-3xl opacity-50" />

              <motion.div initial={{ scale: 0, rotate: -180 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: "spring", stiffness: 200, damping: 15, delay: 0.3 }} className="relative w-24 h-24 mb-6">
                <div className="absolute inset-0 bg-gradient-to-br from-green-400 to-emerald-600 rounded-full shadow-lg shadow-green-500/30" />
                <motion.svg viewBox="0 0 24 24" className="absolute inset-0 w-full h-full p-6" fill="none" stroke="white" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                  <motion.path d="M5 13l4 4L19 7" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.5, delay: 0.6, ease: "easeOut" }} />
                </motion.svg>
                <motion.div initial={{ scale: 1, opacity: 0.5 }} animate={{ scale: 1.8, opacity: 0 }} transition={{ duration: 1.5, delay: 0.5, repeat: Infinity, repeatDelay: 1 }} className="absolute inset-0 bg-green-400 rounded-full" />
              </motion.div>

              <motion.h2 initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.5 }} className="text-2xl font-black text-gray-900 mb-2" style={{ fontFamily: "var(--font-heading)" }}>
                تم الطلب بنجاح
              </motion.h2>
              <motion.p initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.6 }} className="text-gray-500 text-sm mb-6 leading-relaxed" style={{ fontFamily: "var(--font-dm)" }}>
                شكراً لك! سيتم التواصل معك قريباً لتأكيد الطلبية.
              </motion.p>

              <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.7 }} className="w-full bg-gray-50 rounded-2xl p-5 mb-6 border border-gray-100">
                <div className="flex items-center gap-3 mb-3 pb-3 border-b border-gray-100">
                  <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-gray-800 to-gray-900 flex items-center justify-center">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M20.38 3.46L16 2a4 4 0 01-8 0L3.62 3.46a2 2 0 00-1.34 2.23l.58 3.47a1 1 0 00.99.84H6v10c0 1.1.9 2 2 2h8a2 2 0 002-2V10h2.15a1 1 0 00.99-.84l.58-3.47a2 2 0 00-1.34-2.23z" /></svg>
                  </div>
                  <div className="text-left" dir="ltr">
                    <p className="text-sm font-bold text-gray-900" style={{ fontFamily: "var(--font-dm)" }}>
                      {confirmedUpsell ? `${item.name} + ${upsellItemLabel}` : item.name}
                    </p>
                    <p className="text-xs text-gray-500">
                      {hasColorSelector ? `${item.colorName} • ` : ""}{showSizes ? `${selectedSize} • ` : ""}{selectedQuantity}x
                      {confirmedUpsell ? ` • ${upsellItemLabel} (${effectiveUpsellPrice.toLocaleString("en")} DA)` : ""}
                      {` • ${deliveryType === "stopdesk" ? "استلام من المكتب (Stop Desk)" : "توصيل للمنزل (Domicile)"}`}
                    </p>
                  </div>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-xs text-gray-500 font-medium">المبلغ الإجمالي</span>
                  <span className="text-lg font-black text-gray-900" style={{ fontFamily: "var(--font-heading)" }} dir="ltr">
                    {(totalPrice + (confirmedUpsell ? effectiveUpsellPrice : 0)).toLocaleString("en")} DA
                  </span>
                </div>
              </motion.div>

              <motion.button initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.8 }} onClick={() => setOrderSuccess(false)} className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-gray-900 to-gray-800 text-white font-bold text-sm tracking-wide shadow-lg shadow-gray-900/20 active:scale-[0.98] transition-transform" style={{ fontFamily: "var(--font-dm)" }}>
                حسناً
              </motion.button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
};

export default ProductShowcase;
