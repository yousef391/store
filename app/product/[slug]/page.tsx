"use client";

import { useState, useEffect } from "react";
import ProductShowcase from "@/components/product/ProductShowcase";
import {
  products as defaultProducts,
  noctaProducts,
  noctaTeeEnsembleProducts,
  noctaSweatProducts,
  noctaHoodieProducts,
  poloProducts,
  nyProducts,
  nikeJoggerProducts,
  adidasSnapProducts,
  bmwProducts,
  debardeurProducts,
  jordanProducts,
  jordanParisProducts,
  chineseJacketProducts,
  nikeAirMaxProducts,
  stussyHoodieProducts,
  bmwTracksuitProducts,
  nikeHalfZipProducts,
  poloHalfZipProducts,
  ShowcaseProduct,
} from "@/data/products";
import { supabase } from "@/lib/supabase";
import { notFound } from "next/navigation";

export default function ProductPage({ params }: { params: { slug: string } }) {
  const decodedSlug = decodeURIComponent(params.slug);
  const staticProduct = defaultProducts.find((p) => p.slug === params.slug || p.slug === decodedSlug);
  const [productData, setProductData] = useState(staticProduct);
  const [dynamicVariants, setDynamicVariants] = useState<ShowcaseProduct[] | null>(null);
  const [zonePrices, setZonePrices] = useState<Record<number, number> | undefined>(undefined);
  const [stopdeskZonePrices, setStopdeskZonePrices] = useState<Record<number, number> | undefined>(undefined);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    console.log("[ProductPage] decodedSlug:", decodedSlug, "staticProduct:", staticProduct?.name);
    // Fetch product data + store settings (zone prices) in parallel
    const fetchProduct = supabase
      .from("products")
      .select("*")
      .eq("slug", decodedSlug)
      .single();

    const fetchSettings = supabase
      .from("store_settings")
      .select("zone_prices")
      .eq("id", 1)
      .single();

    Promise.all([fetchProduct, fetchSettings])
      .then(async ([productRes, settingsRes]) => {
        console.log("[ProductPage] fetched:", productRes.data?.id, "err:", productRes.error);
        const data = productRes.data;
        if (data) {
          const currentProduct = {
            id: data.id,
            slug: data.slug,
            name: data.name,
            description: data.description,
            price: data.price,
            originalPrice: data.original_price || staticProduct?.originalPrice,
            bundlePrice: data.slug === "debardeur-nike-dri-fit" && data.bundle_price === 4500 ? 3100 : (data.bundle_price || staticProduct?.bundlePrice || 3100),
            triplePrice: data.triple_price || staticProduct?.triplePrice || (data.slug === "debardeur-nike-dri-fit" ? 4500 : undefined),
            sizes: data.sizes || staticProduct?.sizes || ["S", "M", "L", "XL", "XXL"],
            stock: data.stock,
            status: data.status,
            images: data.images || [],
            category: data.category,
            colors: data.colors || [],
            tag: data.tag,
            isFeatured: data.is_featured,
            rating: data.rating || 4.9,
            reviewCount: data.review_count || 50,
            dateAdded: data.date_added,
            showcaseType: data.showcase_type || "nocta",
            upsellPrice: data.upsell_price || staticProduct?.upsellPrice,
          };
          setProductData(currentProduct);

          // Try fetching showcase variants from database
          const { data: dbVariants } = await supabase
            .from("showcase_variants")
            .select("*")
            .eq("product_id", data.id)
            .order("sort_order");

          const dbImages: string[] = data.images || [];
          const dbColors: { name: string; hex: string; image?: string; active?: boolean; disabledSizes?: string[] }[] = data.colors || [];
          const dbName: string = data.name || currentProduct.name;
          const dbDesc: string = data.description || currentProduct.description;

          const getBaseVariants = (type: string) => {
            if (params.slug === "chinese-jacket" || params.slug === "veste-chinese-style-importation" || type === "chinese_jacket") return chineseJacketProducts;
            if (params.slug === "pantalon-track-adidas-3-stripes-snap" || type === "adidas_snap") return adidasSnapProducts;
            if (params.slug === "pantalon-jogger-nike-straight-leg" || type === "nike_jogger") return nikeJoggerProducts;
            if (params.slug === "ensemble-ny-yankees-heavy-fleece" || type === "ny") return nyProducts;
            if (params.slug === "pull-polo-jordan-paris-jacquard" || type === "jordan_paris") return jordanParisProducts;
            if (params.slug === "ensemble-polo-ralph-lauren-premium" || type === "polo") return poloProducts;
            if (params.slug === "nike-nocta-zip-hoodie-ensemble" || type === "nocta_hoodie") return noctaHoodieProducts;
            if (params.slug === "nike-nocta-sweatshirt-ensemble" || type === "nocta_sweat") return noctaSweatProducts;
            if (params.slug === "nike-nocta-tshirt-pantalon-ensemble" || type === "nocta_tee") return noctaTeeEnsembleProducts;
            if (params.slug === "tshirt-oversize-jordan-minimalist" || type === "jordan") return jordanProducts;
            if (type === "debardeur" || params.slug === "debardeur-nike-dri-fit") return debardeurProducts;
            if (type === "nike_halfzip" || params.slug === "nike-dri-fit-half-zip") return nikeHalfZipProducts;
            if (type === "polo_halfzip" || params.slug === "ensemble-polo-ralph-lauren-half-zip") return poloHalfZipProducts;
            if (type === "bmw_tracksuit" || params.slug === "ensemble-bmw-m-tracksuit") return bmwTracksuitProducts;
            if (type === "bmw" || params.slug === "bmw-motorsport-ensemble") return bmwProducts;
            if (type === "nike_air_max" || params.slug === "nike-air-max-ensemble") return nikeAirMaxProducts;
            if (type === "stussy_hoodie" || params.slug === "ensemble-stussy-hoodie" || params.slug === "ensemble-stussy-hoodie-marron") return stussyHoodieProducts;
            return noctaProducts;
          };
          const baseVariants = getBaseVariants(currentProduct.showcaseType);

          if (dbColors.length > 0) {
            // Always prioritize products.colors from dashboard so edits, deactivations, and per-color sizes reflect live
            const productSizes: string[] = Array.isArray(data.sizes) ? data.sizes : currentProduct.sizes || [];
            const activeColors = dbColors.filter((col) => {
              if (col.active === false) return false;
              if (productSizes.length > 0 && Array.isArray(col.disabledSizes)) {
                const hasAnyActiveSize = productSizes.some((s) => !col.disabledSizes!.includes(s));
                if (!hasAnyActiveSize) return false;
              }
              return true;
            });
            const colorsToBuild = activeColors.length > 0 ? activeColors : dbColors;

            const built: ShowcaseProduct[] = colorsToBuild.map((col, idx) => {
              const matchedDbVar =
                (dbVariants || []).find(
                  (v: Record<string, unknown>) =>
                    typeof v.color_name === "string" &&
                    v.color_name.toLowerCase() === col.name.toLowerCase()
                ) || (dbVariants || [])[idx];
              const base = baseVariants[idx] || baseVariants[0];
              const matchedImage =
                col.image ||
                (matchedDbVar?.image as string) ||
                dbImages[idx] ||
                dbImages[0] ||
                base?.image ||
                "";

              return {
                ...base,
                id: (matchedDbVar?.id as number) || (base?.id || 1000) + idx * 100,
                name: dbName,
                bg: (matchedDbVar?.bg as string) || base?.bg || "#050505",
                desc: (matchedDbVar?.description as string) || dbDesc,
                review: (matchedDbVar?.review as string) || base?.review || "",
                productType: (matchedDbVar?.product_type as string) || base?.productType || "set",
                image: matchedImage,
                colorName: col.name,
                tag: col.name,
                swatch: col.hex,
                disabledSizes: Array.isArray(col.disabledSizes) ? col.disabledSizes : [],
              };
            });
            setDynamicVariants(built);
          } else if (dbVariants && dbVariants.length > 0) {
            const built: ShowcaseProduct[] = dbVariants.map((v: Record<string, unknown>) => ({
              id: v.id as number,
              name: (v.name as string) || data.name,
              bg: (v.bg as string) || "#0a0a0a",
              tag: (v.tag as string) || (v.color_name as string) || "Noir",
              swatch: (v.swatch as string) || "#111111",
              desc: (v.description as string) || data.description,
              review: (v.review as string) || "",
              productType: (v.product_type as string) || "set",
              image: (v.image as string) || (data.images && data.images[0]) || "",
              colorName: (v.color_name as string) || "Noir",
            }));
            setDynamicVariants(built);
          } else if (dbImages.length > 0) {
            const built: ShowcaseProduct[] = dbImages.map((img, idx) => {
              const base = baseVariants[idx] || baseVariants[0];
              return {
                ...base,
                id: base.id + idx * 100,
                name: dbName,
                desc: dbDesc,
                image: img,
              };
            });
            setDynamicVariants(built);
          }
        } else if (productRes.error?.code === "PGRST116") {
          setProductData(undefined);
        } else if (staticProduct) {
          setProductData(staticProduct);
        }

        // Load zone prices from store_settings
        if (settingsRes.data?.zone_prices) {
          setZonePrices(settingsRes.data.zone_prices);
          if (settingsRes.data.zone_prices.stopdesk) {
            setStopdeskZonePrices(settingsRes.data.zone_prices.stopdesk);
          }
        }

        setLoading(false);
      })
      .catch(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [decodedSlug]);

  // Show loading until Supabase data arrives
  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-black">
        <div className="w-8 h-8 border-2 border-white/20 border-t-white rounded-full animate-spin" />
      </div>
    );
  }

  if (!productData) notFound();

  const fallbackVariants =
    params.slug === "chinese-jacket" || params.slug === "veste-chinese-style-importation" || productData.showcaseType === "chinese_jacket"
      ? chineseJacketProducts
      : params.slug === "pantalon-track-adidas-3-stripes-snap" || productData.showcaseType === "adidas_snap"
      ? adidasSnapProducts
      : params.slug === "pantalon-jogger-nike-straight-leg" || productData.showcaseType === "nike_jogger"
      ? nikeJoggerProducts
      : params.slug === "ensemble-ny-yankees-heavy-fleece" || productData.showcaseType === "ny"
      ? nyProducts
      : params.slug === "pull-polo-jordan-paris-jacquard" || productData.showcaseType === "jordan_paris"
      ? jordanParisProducts
      : params.slug === "ensemble-polo-ralph-lauren-premium" || productData.showcaseType === "polo"
      ? poloProducts
      : params.slug === "nike-nocta-zip-hoodie-ensemble" || productData.showcaseType === "nocta_hoodie"
      ? noctaHoodieProducts
      : params.slug === "nike-nocta-sweatshirt-ensemble" || productData.showcaseType === "nocta_sweat"
      ? noctaSweatProducts
      : params.slug === "nike-nocta-tshirt-pantalon-ensemble" || productData.showcaseType === "nocta_tee"
      ? noctaTeeEnsembleProducts
      : params.slug === "tshirt-oversize-jordan-minimalist" || productData.showcaseType === "jordan"
      ? jordanProducts
      : params.slug === "debardeur-nike-dri-fit" || productData.showcaseType === "debardeur"
      ? debardeurProducts
      : params.slug === "nike-dri-fit-half-zip" || productData.showcaseType === "nike_halfzip"
      ? nikeHalfZipProducts
      : params.slug === "ensemble-polo-ralph-lauren-half-zip" || productData.showcaseType === "polo_halfzip"
      ? poloHalfZipProducts
      : productData.showcaseType === "bmw_tracksuit" || params.slug === "ensemble-bmw-m-tracksuit"
      ? bmwTracksuitProducts
      : productData.showcaseType === "bmw"
      ? bmwProducts
      : productData.showcaseType === "nike_air_max" || params.slug === "nike-air-max-ensemble"
      ? nikeAirMaxProducts
      : productData.showcaseType === "stussy_hoodie" || params.slug === "ensemble-stussy-hoodie" || params.slug === "ensemble-stussy-hoodie-marron"
      ? stussyHoodieProducts
      : noctaProducts;
  const variants = dynamicVariants || fallbackVariants;

  return (
    <ProductShowcase
      variants={variants}
      singlePrice={productData.price}
      originalPrice={productData.originalPrice || (productData.slug === "ensemble-ny-yankees-heavy-fleece" ? productData.price + 2000 : undefined)}
      bundlePrice={productData.bundlePrice}
      triplePrice={productData.triplePrice}
      upsellPrice={
        params.slug === "ensemble-ny-yankees-heavy-fleece" || productData.showcaseType === "ny"
          ? undefined
          : productData.upsellPrice
      }
      hasBagUpsell={
        params.slug !== "chinese-jacket" &&
        params.slug !== "veste-chinese-style-importation" &&
        productData.showcaseType !== "chinese_jacket" &&
        params.slug !== "ensemble-ny-yankees-heavy-fleece" &&
        productData.showcaseType !== "ny"
      }
      sizes={productData.sizes}
      hasColorSelector={
        (productData.colors && productData.colors.filter((c) => c.active !== false).length > 1) ||
        (
          (!productData.colors || productData.colors.length === 0) &&
          productData.slug !== "nike-nocta-zip-hoodie-ensemble" &&
          productData.slug !== "ensemble-stussy-hoodie" &&
          productData.slug !== "ensemble-stussy-hoodie-marron" &&
          productData.showcaseType !== "stussy_hoodie" &&
          productData.slug !== "ensemble-ny-yankees-heavy-fleece" &&
          productData.showcaseType !== "ny" &&
          productData.slug !== "ensemble-bmw-m-tracksuit" &&
          productData.showcaseType !== "bmw_tracksuit"
        )
      }
      hasSizeSelector={true}
      zonePrices={zonePrices}
      stopdeskZonePrices={stopdeskZonePrices}
      showReviews={true}
      productId={productData.id}
      productSlug={productData.slug}
      productName={productData.name}
      productCategory={productData.category}
    />
  );
}
