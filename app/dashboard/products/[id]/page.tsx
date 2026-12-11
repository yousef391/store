"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { ArrowLeft, Save, ImagePlus, X, Trash2, Plus, Check, Eye, EyeOff } from "lucide-react";
import { fetchProducts, updateProduct as apiUpdateProduct, deleteProduct, createHistory } from "@/lib/api";
import Modal from "@/components/ui/Modal";
import Button from "@/components/ui/Button";

interface ProductColor {
  name: string;
  hex: string;
  image?: string;
  active?: boolean;
  disabledSizes?: string[];
}

interface Product {
  id: number;
  slug: string;
  name: string;
  description: string;
  price: number;
  bundle_price: number;
  images: string[];
  category: string;
  sizes: string[];
  colors?: ProductColor[];
  status: string;
  stock: number;
}

const PRESET_COLORS: { name: string; hex: string }[] = [
  { name: "Noir", hex: "#111111" },
  { name: "Blanc", hex: "#ffffff" },
  { name: "Gris Clair", hex: "#d1d5db" },
  { name: "Gris Foncé", hex: "#4b5563" },
  { name: "Bleu Nuit", hex: "#0f172a" },
  { name: "Bleu Roi", hex: "#1d4ed8" },
  { name: "Marron", hex: "#4a2e1b" },
  { name: "Beige", hex: "#d4b996" },
  { name: "Kaki", hex: "#556b2f" },
  { name: "Rouge", hex: "#dc2626" },
  { name: "Bordeaux", hex: "#881337" },
  { name: "Vert", hex: "#059669" },
];

export default function EditProductPage({ params }: { params: { id: string } }) {
  const router = useRouter();
  const productId = parseInt(params.id);

  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);

  // Form state
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [price, setPrice] = useState(0);
  const [bundlePrice, setBundlePrice] = useState(0);
  const [sizes, setSizes] = useState<string[]>([]);
  const [colors, setColors] = useState<ProductColor[]>([]);
  const [images, setImages] = useState<string[]>([]);
  const [stock, setStock] = useState(0);
  const [status, setStatus] = useState<string>("active");
  const [newSize, setNewSize] = useState("");
  const [newColorName, setNewColorName] = useState("");
  const [newColorHex, setNewColorHex] = useState("#111111");
  const [newImageUrl, setNewImageUrl] = useState("");
  const [saved, setSaved] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  useEffect(() => {
    fetchProducts().then((data) => {
      const p = (data || []).find((p: Product) => p.id === productId);
      if (p) {
        setProduct(p);
        setName(p.name);
        setDescription(p.description);
        setPrice(p.price);
        setBundlePrice(p.bundle_price);
        setSizes(Array.isArray(p.sizes) ? [...p.sizes] : []);
        setColors(
          Array.isArray(p.colors)
            ? (p.colors as ProductColor[]).map((c: ProductColor) => ({
                name: c.name || "Noir",
                hex: c.hex || "#111111",
                image: c.image,
                active: c.active !== false,
                disabledSizes: Array.isArray(c.disabledSizes) ? c.disabledSizes : [],
              }))
            : []
        );
        setImages(Array.isArray(p.images) ? [...p.images] : []);
        setStock(p.stock);
        setStatus(p.status);
      }
      setLoading(false);
    }).catch(() => setLoading(false));
  }, [productId]);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[40vh]">
        <div className="w-6 h-6 border-2 border-accent border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!product) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] text-center">
        <div className="w-16 h-16 rounded-2xl bg-white/5 flex items-center justify-center mb-4">
          <X size={24} className="text-gray-600" />
        </div>
        <h2 className="text-lg font-bold text-white mb-2">Product not found</h2>
        <button onClick={() => router.push("/dashboard/products")} className="text-sm text-accent hover:underline mt-2">
          ← Back to products
        </button>
      </div>
    );
  }

  const savings = (price * 2) - bundlePrice;
  const discountPercent = price > 0 ? Math.round((savings / (price * 2)) * 100) : 0;

  const handleSave = async () => {
    try {
      await apiUpdateProduct(productId, {
        name,
        description,
        price,
        bundle_price: bundlePrice,
        sizes,
        colors,
        images,
        stock,
        status,
      });
      await createHistory({
        action: "product_updated",
        description: `Product "${name}" updated`,
        details: `Price: ${price} DA, Bundle: ${bundlePrice} DA, Sizes: ${sizes.join(", ")}, Colors: ${colors.map((c) => c.name).join(", ")}`,
      });
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } catch (err) {
      console.error("Failed to save:", err);
    }
  };

  const handleDeleteProduct = async () => {
    setIsDeleting(true);
    setDeleteError(null);
    try {
      if (typeof deleteProduct === "function") {
        await deleteProduct(productId);
      } else {
        const res = await fetch(`/api/products?id=${productId}`, { method: "DELETE" });
        if (!res.ok) {
          const errorData = await res.json().catch(() => ({}));
          throw new Error(errorData.error || "Failed to delete product");
        }
      }
      try {
        await createHistory({
          action: "product_deleted",
          description: `Product "${name}" deleted`,
          details: `ID: ${productId}, Slug: ${product.slug}, Price: ${price} DA`,
        });
      } catch (hErr) {
        console.warn("Failed to create history entry:", hErr);
      }
      router.push("/dashboard/products");
    } catch (err: unknown) {
      console.error("Failed to delete product:", err);
      setDeleteError(err instanceof Error ? err.message : "Failed to delete product. Please try again.");
      setIsDeleting(false);
    }
  };

  const addSize = () => {
    const s = newSize.trim().toUpperCase();
    if (s && !sizes.includes(s)) {
      setSizes([...sizes, s]);
      setNewSize("");
    }
  };

  const removeSize = (size: string) => setSizes(sizes.filter((s) => s !== size));

  const addColor = (nameToAdd?: string, hexToAdd?: string) => {
    const cName = (nameToAdd || newColorName).trim();
    const cHex = (hexToAdd || newColorHex).trim() || "#111111";
    if (!cName) return;
    if (colors.some((c) => c.name.toLowerCase() === cName.toLowerCase())) return;
    setColors([...colors, { name: cName, hex: cHex, active: true, disabledSizes: [] }]);
    setNewColorName("");
    setNewColorHex("#111111");
  };

  const removeColor = (index: number) => {
    setColors(colors.filter((_, i) => i !== index));
  };

  const updateColor = (index: number, updates: Partial<ProductColor>) => {
    setColors(colors.map((c, i) => (i === index ? { ...c, ...updates } : c)));
  };

  const toggleColorActive = (index: number) => {
    setColors(
      colors.map((c, i) =>
        i === index ? { ...c, active: c.active === false ? true : false } : c
      )
    );
  };

  const toggleColorSize = (index: number, size: string) => {
    setColors(
      colors.map((c, i) => {
        if (i !== index) return c;
        const currentDisabled = Array.isArray(c.disabledSizes) ? c.disabledSizes : [];
        const isDisabled = currentDisabled.includes(size);
        const nextDisabled = isDisabled
          ? currentDisabled.filter((s) => s !== size)
          : [...currentDisabled, size];
        return { ...c, disabledSizes: nextDisabled };
      })
    );
  };

  const addImage = () => {
    const url = newImageUrl.trim();
    if (url && !images.includes(url)) {
      setImages([...images, url]);
      setNewImageUrl("");
    }
  };

  const removeImage = (url: string) => setImages(images.filter((i) => i !== url));

  const moveImage = (index: number, direction: -1 | 1) => {
    const newImages = [...images];
    const swapIndex = index + direction;
    if (swapIndex < 0 || swapIndex >= newImages.length) return;
    [newImages[index], newImages[swapIndex]] = [newImages[swapIndex], newImages[index]];
    setImages(newImages);
  };

  return (
    <div className="flex flex-col gap-6 max-w-4xl">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button onClick={() => router.push("/dashboard/products")} className="p-2 bg-white/5 hover:bg-white/10 rounded-xl text-gray-400 hover:text-white transition-all">
            <ArrowLeft size={18} />
          </button>
          <div>
            <h1 className="text-xl md:text-2xl font-bold text-white font-heading">Edit Product</h1>
            <p className="text-sm text-gray-500 mt-0.5">{product.slug}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setDeleteError(null);
              setShowDeleteModal(true);
            }}
            className="flex items-center gap-1.5 px-3.5 py-2.5 bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/20 rounded-xl text-sm font-semibold transition-all active:scale-[0.97]"
            title="Delete Product"
          >
            <Trash2 size={16} />
            <span className="hidden sm:inline">Delete</span>
          </button>
          <button onClick={handleSave} className={`flex items-center gap-2 px-5 py-2.5 text-sm font-bold rounded-xl transition-all active:scale-[0.97] ${saved ? "bg-emerald-500 text-white" : "bg-accent text-black hover:bg-accent-hover"}`}>
            {saved ? <Check size={16} /> : <Save size={16} />}
            {saved ? "Saved!" : "Save Changes"}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 flex flex-col gap-6">
          {/* Basic Info */}
          <div className="bg-surface rounded-2xl border border-white/5 p-5 md:p-6 flex flex-col gap-4">
            <h3 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
              <div className="w-1.5 h-1.5 rounded-full bg-accent" /> Basic Information
            </h3>
            <div>
              <label className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-1.5 block">Product Name</label>
              <input type="text" value={name} onChange={(e) => setName(e.target.value)} className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:ring-2 focus:ring-accent/50 transition-all" />
            </div>
            <div>
              <label className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-1.5 block">Description</label>
              <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={3} className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:ring-2 focus:ring-accent/50 transition-all resize-none" />
            </div>
          </div>

          {/* Pricing */}
          <div className="bg-surface rounded-2xl border border-white/5 p-5 md:p-6 flex flex-col gap-4">
            <h3 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
              <div className="w-1.5 h-1.5 rounded-full bg-emerald-400" /> Pricing & Bundle Offer
            </h3>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-1.5 block">Single Price (DA)</label>
                <input type="number" value={price} onChange={(e) => setPrice(parseInt(e.target.value) || 0)} className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-sm text-white font-bold tabular-nums focus:outline-none focus:ring-2 focus:ring-accent/50 transition-all" />
              </div>
              <div>
                <label className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-1.5 block">Bundle Price (DA)</label>
                <input type="number" value={bundlePrice} onChange={(e) => setBundlePrice(parseInt(e.target.value) || 0)} className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-sm text-white font-bold tabular-nums focus:outline-none focus:ring-2 focus:ring-accent/50 transition-all" />
              </div>
            </div>
            {price > 0 && bundlePrice > 0 && (
              <div className="bg-gradient-to-r from-amber-500/10 to-orange-500/10 border border-amber-500/20 rounded-xl p-4">
                <p className="text-xs font-bold text-amber-400 mb-2">📦 Bundle Offer Preview</p>
                <div className="flex items-center justify-between">
                  <div className="flex flex-col gap-0.5">
                    <span className="text-white/50 text-xs">2 × {price.toLocaleString()} DA = <span className="line-through">{(price * 2).toLocaleString()} DA</span></span>
                    <span className="text-white font-bold text-lg tabular-nums">{bundlePrice.toLocaleString()} DA</span>
                  </div>
                  <div className="flex flex-col items-end gap-0.5">
                    <span className="text-emerald-400 font-bold text-sm">-{discountPercent}%</span>
                    <span className="text-amber-400 text-xs font-bold">وفّر {savings.toLocaleString()} DA 🔥</span>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Sizes */}
          <div className="bg-surface rounded-2xl border border-white/5 p-5 md:p-6 flex flex-col gap-4">
            <h3 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
              <div className="w-1.5 h-1.5 rounded-full bg-blue-400" /> Available Sizes
            </h3>
            <div className="flex flex-wrap gap-2">
              {sizes.map((size) => (
                <div key={size} className="flex items-center gap-2 bg-white/10 border border-white/10 rounded-xl px-4 py-2.5 group">
                  <span className="text-sm font-bold text-white">{size}</span>
                  <button onClick={() => removeSize(size)} className="text-gray-600 hover:text-red-400 transition-colors opacity-0 group-hover:opacity-100"><X size={12} /></button>
                </div>
              ))}
              <div className="flex items-center gap-1">
                <input type="text" value={newSize} onChange={(e) => setNewSize(e.target.value)} onKeyDown={(e) => e.key === "Enter" && addSize()} placeholder="Add..." className="w-20 bg-white/5 border border-dashed border-white/10 rounded-xl px-3 py-2.5 text-sm text-white placeholder:text-gray-600 focus:outline-none focus:border-accent/50 transition-all" />
                <button onClick={addSize} className="p-2.5 bg-white/5 hover:bg-accent/20 border border-dashed border-white/10 rounded-xl text-gray-500 hover:text-accent transition-all"><Plus size={14} /></button>
              </div>
            </div>
          </div>

          {/* Colors */}
          <div className="bg-surface rounded-2xl border border-white/5 p-5 md:p-6 flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
                <div className="w-1.5 h-1.5 rounded-full bg-pink-400" /> Available Colors / Couleurs
                <span className="text-[10px] text-gray-500 font-normal ml-1">({colors.length} {colors.length === 1 ? "couleur" : "couleurs"})</span>
              </h3>
            </div>

            {/* Existing Colors List */}
            {colors.length > 0 ? (
              <div className="flex flex-col gap-3">
                {colors.map((color, idx) => {
                  const isColorActive = color.active !== false;
                  const disabledList = Array.isArray(color.disabledSizes) ? color.disabledSizes : [];
                  const activeSizesCount = sizes.filter((s) => !disabledList.includes(s)).length;

                  return (
                    <div
                      key={idx}
                      className={`flex flex-col gap-2.5 border rounded-xl p-3 transition-all ${
                        isColorActive
                          ? "bg-white/[0.03] hover:bg-white/[0.05] border-white/10"
                          : "bg-red-500/[0.03] border-red-500/20 opacity-65"
                      }`}
                    >
                      <div className="flex flex-wrap items-center gap-2.5">
                        {/* Visual Color Swatch & Native Color Picker */}
                        <div
                          className="relative w-8 h-8 rounded-full border border-white/30 shadow-md shrink-0 overflow-hidden cursor-pointer group"
                          style={{ backgroundColor: color.hex }}
                        >
                          <input
                            type="color"
                            value={color.hex}
                            onChange={(e) => updateColor(idx, { hex: e.target.value })}
                            title="Cliquer pour changer la couleur"
                            className="opacity-0 absolute inset-0 cursor-pointer w-full h-full"
                          />
                        </div>

                        {/* Color Name */}
                        <input
                          type="text"
                          value={color.name}
                          onChange={(e) => updateColor(idx, { name: e.target.value })}
                          placeholder="Nom (ex: Noir, Blanc, Gris)"
                          className="flex-1 min-w-[120px] bg-white/5 border border-white/10 rounded-lg px-3 py-1.5 text-sm text-white font-medium focus:outline-none focus:border-accent/50 transition-all"
                        />

                        {/* Hex Code */}
                        <div className="flex items-center gap-1 bg-white/5 border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-gray-300 font-mono">
                          <span>#</span>
                          <input
                            type="text"
                            value={color.hex.replace("#", "")}
                            onChange={(e) => updateColor(idx, { hex: e.target.value.startsWith("#") ? e.target.value : `#${e.target.value}` })}
                            className="w-16 bg-transparent text-xs text-gray-200 font-mono focus:outline-none"
                          />
                        </div>

                        {/* Image Link (Optional) */}
                        {images.length > 0 && (
                          <select
                            value={color.image || ""}
                            onChange={(e) => updateColor(idx, { image: e.target.value || undefined })}
                            className="bg-white/5 border border-white/10 rounded-lg px-2 py-1.5 text-xs text-gray-300 focus:outline-none focus:border-accent/50 max-w-[130px] truncate"
                          >
                            <option value="" className="bg-[#111]">Image par défaut</option>
                            {images.map((img, i) => (
                              <option key={img} value={img} className="bg-[#111]">
                                Image {i + 1}
                              </option>
                            ))}
                          </select>
                        )}

                        {/* Activate / Deactivate Color Toggle */}
                        <button
                          type="button"
                          onClick={() => toggleColorActive(idx)}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-bold border transition-all ${
                            isColorActive
                              ? "bg-emerald-500/15 text-emerald-400 border-emerald-500/30 hover:bg-emerald-500/25"
                              : "bg-red-500/15 text-red-400 border-red-500/30 hover:bg-red-500/25"
                          }`}
                          title={isColorActive ? "Désactiver cette couleur (sans la supprimer)" : "Réactiver cette couleur"}
                        >
                          {isColorActive ? <Eye size={13} /> : <EyeOff size={13} />}
                          <span>{isColorActive ? "Actif" : "Désactivé"}</span>
                        </button>

                        {/* Delete Color */}
                        <button
                          type="button"
                          onClick={() => removeColor(idx)}
                          className="p-1.5 text-gray-500 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-colors"
                          title="Supprimer la couleur"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>

                      {/* Per-Color Sizes Activation/Deactivation */}
                      {sizes.length > 0 && (
                        <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-white/5">
                          <span className="text-[11px] text-gray-400 font-medium mr-1">
                            Tailles ({activeSizesCount}/{sizes.length}):
                          </span>
                          {sizes.map((size) => {
                            const isSizeDisabled = disabledList.includes(size);
                            return (
                              <button
                                key={size}
                                type="button"
                                onClick={() => toggleColorSize(idx, size)}
                                title={
                                  isSizeDisabled
                                    ? `Réactiver la taille ${size} pour ${color.name}`
                                    : `Désactiver la taille ${size} pour ${color.name}`
                                }
                                className={`px-2.5 py-1 rounded-lg text-xs font-bold border transition-all active:scale-95 ${
                                  isSizeDisabled
                                    ? "bg-red-500/10 text-red-400/75 border-red-500/25 line-through hover:bg-red-500/20"
                                    : "bg-emerald-500/15 text-emerald-300 border-emerald-500/30 hover:bg-emerald-500/25"
                                }`}
                              >
                                {size}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="text-xs text-gray-500 italic">Aucune couleur configurée. Ajoute une couleur ci-dessous.</p>
            )}

            {/* Quick Add Presets */}
            <div className="flex flex-col gap-2 pt-2 border-t border-white/5">
              <span className="text-[11px] font-semibold text-gray-400">Couleurs populaires (clic rapide) :</span>
              <div className="flex flex-wrap gap-1.5">
                {PRESET_COLORS.map((preset) => {
                  const isAdded = colors.some((c) => c.name.toLowerCase() === preset.name.toLowerCase());
                  return (
                    <button
                      key={preset.name}
                      type="button"
                      onClick={() => addColor(preset.name, preset.hex)}
                      disabled={isAdded}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium border transition-all ${
                        isAdded
                          ? "bg-white/5 text-gray-500 border-white/5 opacity-50 cursor-not-allowed"
                          : "bg-white/[0.04] hover:bg-white/[0.08] text-gray-300 border-white/10 hover:border-white/20 active:scale-95"
                      }`}
                    >
                      <span className="w-2.5 h-2.5 rounded-full border border-white/20 shrink-0" style={{ backgroundColor: preset.hex }} />
                      <span>{preset.name}</span>
                      {isAdded && <Check size={11} className="text-emerald-400 ml-0.5" />}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Custom Color Add Row */}
            <div className="flex flex-wrap items-center gap-2 pt-2">
              <div className="relative w-9 h-9 rounded-xl border border-white/20 shadow-md shrink-0 overflow-hidden cursor-pointer" style={{ backgroundColor: newColorHex }}>
                <input
                  type="color"
                  value={newColorHex}
                  onChange={(e) => setNewColorHex(e.target.value)}
                  title="Choisir couleur"
                  className="opacity-0 absolute inset-0 cursor-pointer w-full h-full"
                />
              </div>
              <input
                type="text"
                value={newColorName}
                onChange={(e) => setNewColorName(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && addColor()}
                placeholder="Nom personnalisé (ex: Bleu Ciel)..."
                className="flex-1 min-w-[140px] bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-sm text-white placeholder:text-gray-600 focus:outline-none focus:border-accent/50 transition-all"
              />
              <button
                type="button"
                onClick={() => addColor()}
                className="px-4 py-2 bg-white/5 hover:bg-accent/20 border border-white/10 rounded-xl text-gray-300 hover:text-accent text-sm font-bold transition-all flex items-center gap-1.5 shrink-0"
              >
                <Plus size={14} /> Ajouter
              </button>
            </div>
          </div>

          {/* Images */}
          <div className="bg-surface rounded-2xl border border-white/5 p-5 md:p-6 flex flex-col gap-4">
            <h3 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
              <div className="w-1.5 h-1.5 rounded-full bg-purple-400" /> Product Images
              <span className="text-[10px] text-gray-500 font-normal ml-1">({images.length} images)</span>
            </h3>
            <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
              {images.map((img, idx) => (
                <div key={img} className="relative group aspect-square rounded-xl overflow-hidden bg-white/5 border border-white/10">
                  <Image src={img} alt={`Product ${idx + 1}`} fill className="object-cover" sizes="200px" />
                  <div className="absolute inset-0 bg-black/0 group-hover:bg-black/50 transition-colors flex items-center justify-center gap-2 opacity-0 group-hover:opacity-100">
                    {idx > 0 && <button onClick={() => moveImage(idx, -1)} className="p-1.5 bg-white/20 hover:bg-white/30 rounded-lg text-white text-xs">←</button>}
                    <button onClick={() => removeImage(img)} className="p-1.5 bg-red-500/80 hover:bg-red-500 rounded-lg text-white"><Trash2 size={12} /></button>
                    {idx < images.length - 1 && <button onClick={() => moveImage(idx, 1)} className="p-1.5 bg-white/20 hover:bg-white/30 rounded-lg text-white text-xs">→</button>}
                  </div>
                  {idx === 0 && <span className="absolute top-2 left-2 bg-accent text-black text-[9px] font-bold px-2 py-0.5 rounded-md">PRIMARY</span>}
                </div>
              ))}
              <div className="aspect-square rounded-xl border-2 border-dashed border-white/10 flex flex-col items-center justify-center gap-2 hover:border-accent/30 transition-colors">
                <ImagePlus size={20} className="text-gray-600" />
                <span className="text-[10px] text-gray-600 font-medium">Add Image</span>
              </div>
            </div>
            <div className="flex gap-2">
              <input type="text" value={newImageUrl} onChange={(e) => setNewImageUrl(e.target.value)} onKeyDown={(e) => e.key === "Enter" && addImage()} placeholder="Image path (e.g. /products/new.png)" className="flex-1 bg-white/5 border border-white/10 rounded-xl px-4 py-2.5 text-sm text-white placeholder:text-gray-600 focus:outline-none focus:ring-2 focus:ring-accent/50 transition-all" />
              <button onClick={addImage} className="px-4 py-2.5 bg-white/5 hover:bg-accent/20 border border-white/10 rounded-xl text-gray-400 hover:text-accent text-sm font-bold transition-all">Add</button>
            </div>
          </div>
        </div>

        {/* Right Column */}
        <div className="flex flex-col gap-6">
          <div className="bg-surface rounded-2xl border border-white/5 p-5 flex flex-col gap-4">
            <h3 className="text-sm font-bold text-white uppercase tracking-wider">Status</h3>
            <div className="flex flex-col gap-2">
              {(["active", "out_of_stock", "draft"] as const).map((s) => (
                <button key={s} onClick={() => setStatus(s)} className={`flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-all ${status === s ? "bg-white/10 text-white border border-white/20" : "bg-white/[0.02] text-gray-500 border border-white/5 hover:bg-white/5"}`}>
                  <div className={`w-2.5 h-2.5 rounded-full ${s === "active" ? "bg-emerald-400" : s === "out_of_stock" ? "bg-red-400" : "bg-gray-500"}`} />
                  {s === "active" ? "Active" : s === "out_of_stock" ? "Out of Stock" : "Draft"}
                </button>
              ))}
            </div>
          </div>

          <div className="bg-surface rounded-2xl border border-white/5 p-5 flex flex-col gap-4">
            <h3 className="text-sm font-bold text-white uppercase tracking-wider">Stock</h3>
            <input type="number" value={stock} onChange={(e) => setStock(parseInt(e.target.value) || 0)} className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-sm text-white font-bold tabular-nums focus:outline-none focus:ring-2 focus:ring-accent/50 transition-all" />
          </div>

          <div className="bg-surface rounded-2xl border border-white/5 p-5 flex flex-col gap-4">
            <h3 className="text-sm font-bold text-white uppercase tracking-wider">Preview</h3>
            <div className="rounded-xl overflow-hidden border border-white/10">
              {images[0] && (
                <div className="relative aspect-square bg-white/5">
                  <Image src={images[0]} alt={name} fill className="object-cover" sizes="300px" />
                </div>
              )}
              <div className="p-3">
                <h4 className="text-sm font-bold text-white truncate">{name || "Product Name"}</h4>
                <div className="flex items-center gap-2 mt-2">
                  <span className="text-sm font-bold text-white tabular-nums">{price.toLocaleString()} DA</span>
                  {bundlePrice > 0 && bundlePrice < price * 2 && <span className="text-[10px] text-amber-400 font-bold">2 pcs: {bundlePrice.toLocaleString()} DA</span>}
                </div>
                <div className="flex flex-wrap gap-1 mt-2">
                  {sizes.map((s) => <span key={s} className="text-[10px] text-gray-400 bg-white/5 px-2 py-0.5 rounded-md font-bold">{s}</span>)}
                </div>
              </div>
            </div>
          </div>

          <div className="bg-surface rounded-2xl border border-white/5 p-5 flex flex-col gap-3">
            <h3 className="text-sm font-bold text-white uppercase tracking-wider">Quick Actions</h3>
            <a href={`/product/${product.slug}`} target="_blank" rel="noopener noreferrer" className="flex items-center justify-center gap-2 px-4 py-3 bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl text-sm text-gray-300 hover:text-white font-medium transition-all">
              View Live Page
            </a>
            <button
              type="button"
              onClick={() => {
                setDeleteError(null);
                setShowDeleteModal(true);
              }}
              className="flex items-center justify-center gap-2 px-4 py-3 bg-red-500/10 hover:bg-red-500/20 border border-red-500/20 text-red-400 hover:text-red-300 rounded-xl text-sm font-semibold transition-all"
            >
              <Trash2 size={16} />
              Delete Product
            </button>
          </div>
        </div>
      </div>

      {/* Delete Confirmation Modal */}
      <Modal
        isOpen={showDeleteModal}
        onClose={() => {
          if (!isDeleting) {
            setShowDeleteModal(false);
            setDeleteError(null);
          }
        }}
        title="Delete Product"
        maxWidth="max-w-md"
      >
        <div className="flex flex-col gap-5">
          <div className="flex items-start gap-3.5 p-3.5 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400">
            <div className="w-9 h-9 rounded-lg bg-red-500/20 flex items-center justify-center shrink-0 mt-0.5">
              <Trash2 size={18} className="text-red-400" />
            </div>
            <div className="text-xs leading-relaxed">
              <p className="font-bold text-white text-sm mb-0.5">Are you sure?</p>
              This action will permanently delete this product and remove it from the store catalog.
            </div>
          </div>

          <div className="flex items-center gap-3 p-3 bg-white/5 rounded-xl border border-white/5">
            <div className="relative w-12 h-12 rounded-lg overflow-hidden bg-surface-light shrink-0">
              <Image
                src={images[0] || "/placeholder.png"}
                alt={name}
                fill
                className="object-cover"
                sizes="48px"
              />
            </div>
            <div className="min-w-0 flex-1">
              <h4 className="text-sm font-semibold text-white truncate">{name}</h4>
              <p className="text-xs text-gray-500 capitalize">{product.category} • {price.toLocaleString()} DA</p>
            </div>
          </div>

          {deleteError && (
            <p className="text-xs text-red-400 bg-red-500/10 border border-red-500/20 rounded-lg p-2.5">
              {deleteError}
            </p>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-white/5">
            <Button
              variant="outline"
              size="sm"
              disabled={isDeleting}
              onClick={() => {
                setShowDeleteModal(false);
                setDeleteError(null);
              }}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              size="sm"
              loading={isDeleting}
              onClick={handleDeleteProduct}
            >
              <Trash2 size={14} />
              Delete Product
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
