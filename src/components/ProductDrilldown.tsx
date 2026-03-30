"use client";

import { useState, useEffect } from "react";
import { BrandData, Product } from "@/lib/types";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  Cell,
} from "recharts";
import clsx from "clsx";

const BRAND_COLORS: Record<string, string> = {
  Safari: "#6c63ff",
  Skybags: "#ff6584",
  "American Tourister": "#43e97b",
  VIP: "#f7971e",
  Aristocrat: "#38b2ac",
  "Nasher Miles": "#ed8936",
};
const FALLBACKS = ["#6c63ff", "#ff6584", "#43e97b", "#f7971e", "#38b2ac", "#ed8936"];
function getBrandColor(brand: string, i = 0) {
  return BRAND_COLORS[brand] || FALLBACKS[i % FALLBACKS.length];
}

function RatingStars({ rating }: { rating: number | null }) {
  if (!rating) return <span style={{ color: "var(--muted)" }}>—</span>;
  const full = Math.floor(rating);
  const half = rating % 1 >= 0.5;
  return (
    <span className="flex items-center gap-0.5">
      {Array.from({ length: 5 }).map((_, i) => (
        <span
          key={i}
          style={{
            color: i < full ? "#f7971e" : i === full && half ? "#f7971e" : "var(--border)",
            fontSize: 14,
          }}
        >
          ★
        </span>
      ))}
      <span className="ml-1 text-xs font-medium">{rating.toFixed(1)}</span>
    </span>
  );
}

export default function ProductDrilldown({
  brands,
  initialBrand,
  selectedProduct,
  onSelectProduct,
}: {
  brands: BrandData[];
  initialBrand: BrandData | null;
  selectedProduct: Product | null;
  onSelectProduct: (p: Product | null) => void;
}) {
  const [activeBrand, setActiveBrand] = useState<BrandData | null>(initialBrand || brands[0] || null);
  const [sortBy, setSortBy] = useState<"price" | "rating" | "reviews" | "discount">("rating");
  const [priceMin, setPriceMin] = useState(0);
  const [priceMax, setPriceMax] = useState(100000);
  const [search, setSearch] = useState("");

  useEffect(() => {
    if (initialBrand) setActiveBrand(initialBrand);
  }, [initialBrand]);

  const products = activeBrand?.products || [];

  const filtered = products
    .filter((p) => (p.selling_price || 0) >= priceMin && (p.selling_price || 100000) <= priceMax)
    .filter((p) => !search || p.title.toLowerCase().includes(search.toLowerCase()))
    .sort((a, b) => {
      if (sortBy === "price") return (a.selling_price || 0) - (b.selling_price || 0);
      if (sortBy === "rating") return (b.rating || 0) - (a.rating || 0);
      if (sortBy === "reviews") return b.review_count - a.review_count;
      if (sortBy === "discount") return (b.discount_pct || 0) - (a.discount_pct || 0);
      return 0;
    });

  // Rating distribution chart
  const ratingDist = activeBrand?.rating_distribution || {};
  const distData = [5, 4, 3, 2, 1].map((star) => ({
    star: `${star}★`,
    count: ratingDist[String(star)] || 0,
  }));
  const totalRatings = distData.reduce((s, d) => s + d.count, 0);

  const brandColor = activeBrand ? getBrandColor(activeBrand.brand) : "var(--accent)";

  return (
    <div className="space-y-6">
      {/* Brand Selector */}
      <div className="flex flex-wrap gap-2">
        {brands.map((b, i) => (
          <button
            key={b.brand}
            onClick={() => { setActiveBrand(b); onSelectProduct(null); }}
            className="px-4 py-2 rounded-xl text-sm font-medium border transition-all"
            style={{
              background: activeBrand?.brand === b.brand ? getBrandColor(b.brand, i) : "var(--surface)",
              borderColor: activeBrand?.brand === b.brand ? getBrandColor(b.brand, i) : "var(--border)",
              color: activeBrand?.brand === b.brand ? "white" : "var(--muted)",
            }}
          >
            {b.brand}
          </button>
        ))}
      </div>

      {activeBrand && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left: Brand overview + product list */}
          <div className="lg:col-span-1 space-y-5">
            {/* Brand stats */}
            <div
              className="rounded-2xl p-5 border"
              style={{ background: "var(--card)", borderColor: brandColor + "44" }}
            >
              <div className="flex items-center gap-2 mb-4">
                <span className="w-3 h-3 rounded-full" style={{ background: brandColor }} />
                <h3 className="font-semibold">{activeBrand.brand}</h3>
                <span
                  className="text-xs px-2 py-0.5 rounded-full ml-auto"
                  style={{ background: brandColor + "22", color: brandColor }}
                >
                  {activeBrand.price_tier}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-3 text-sm mb-4">
                <div>
                  <p className="text-xs mb-0.5" style={{ color: "var(--muted)" }}>Avg Price</p>
                  <p className="font-semibold">
                    {activeBrand.avg_price
                      ? `₹${activeBrand.avg_price.toLocaleString("en-IN")}`
                      : "—"}
                  </p>
                </div>
                <div>
                  <p className="text-xs mb-0.5" style={{ color: "var(--muted)" }}>Avg Discount</p>
                  <p className="font-semibold">
                    {activeBrand.avg_discount_pct
                      ? `${activeBrand.avg_discount_pct.toFixed(0)}%`
                      : "—"}
                  </p>
                </div>
                <div>
                  <p className="text-xs mb-0.5" style={{ color: "var(--muted)" }}>Avg Rating</p>
                  <p className="font-semibold">⭐ {activeBrand.avg_rating?.toFixed(2) || "—"}</p>
                </div>
                <div>
                  <p className="text-xs mb-0.5" style={{ color: "var(--muted)" }}>Sentiment</p>
                  <p
                    className="font-semibold font-mono"
                    style={{
                      fontFamily: "JetBrains Mono",
                      color:
                        activeBrand.sentiment_score > 0.1
                          ? "#43e97b"
                          : activeBrand.sentiment_score < -0.05
                          ? "#ff6584"
                          : "#f7971e",
                    }}
                  >
                    {activeBrand.sentiment_score > 0 ? "+" : ""}
                    {activeBrand.sentiment_score.toFixed(3)}
                  </p>
                </div>
              </div>

              {/* Rating distribution */}
              <div>
                <p className="text-xs mb-2" style={{ color: "var(--muted)" }}>
                  Rating distribution
                </p>
                {distData.map((d) => (
                  <div key={d.star} className="flex items-center gap-2 mb-1">
                    <span className="text-xs w-6" style={{ color: "var(--muted)" }}>
                      {d.star}
                    </span>
                    <div
                      className="flex-1 h-2 rounded-full overflow-hidden"
                      style={{ background: "var(--border)" }}
                    >
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: totalRatings
                            ? `${(d.count / totalRatings) * 100}%`
                            : "0%",
                          background: brandColor,
                          opacity: 0.7,
                        }}
                      />
                    </div>
                    <span className="text-xs w-8 text-right" style={{ color: "var(--muted)" }}>
                      {d.count}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Themes */}
            <div
              className="rounded-2xl p-5 border space-y-4"
              style={{ background: "var(--card)", borderColor: "var(--border)" }}
            >
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider mb-2" style={{ color: "#43e97b" }}>
                  ✓ What customers love
                </p>
                <div className="space-y-1.5">
                  {(activeBrand.positive_themes || []).slice(0, 6).map((t) => (
                    <div
                      key={t.theme}
                      className="flex items-center justify-between text-xs rounded-lg px-3 py-2"
                      style={{ background: "#43e97b12" }}
                    >
                      <span style={{ color: "#43e97b" }}>{t.theme}</span>
                      <span
                        className="font-mono"
                        style={{ color: "var(--muted)", fontFamily: "JetBrains Mono" }}
                      >
                        ×{t.count}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider mb-2" style={{ color: "#ff6584" }}>
                  ✕ Common complaints
                </p>
                <div className="space-y-1.5">
                  {(activeBrand.negative_themes || []).slice(0, 6).map((t) => (
                    <div
                      key={t.theme}
                      className="flex items-center justify-between text-xs rounded-lg px-3 py-2"
                      style={{ background: "#ff658412" }}
                    >
                      <span style={{ color: "#ff6584" }}>{t.theme}</span>
                      <span
                        className="font-mono"
                        style={{ color: "var(--muted)", fontFamily: "JetBrains Mono" }}
                      >
                        ×{t.count}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Right: Product grid */}
          <div className="lg:col-span-2 space-y-5">
            {/* Filters + Search */}
            <div className="flex flex-wrap items-center gap-3">
              <input
                type="text"
                placeholder="Search products..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="flex-1 min-w-[200px] px-4 py-2 rounded-xl text-sm border outline-none"
                style={{
                  background: "var(--surface)",
                  borderColor: "var(--border)",
                  color: "var(--text)",
                }}
              />
              <div className="flex gap-2">
                {(["rating", "price", "reviews", "discount"] as const).map((s) => (
                  <button
                    key={s}
                    onClick={() => setSortBy(s)}
                    className="px-3 py-2 rounded-xl text-xs font-medium border transition-all capitalize"
                    style={{
                      background: sortBy === s ? brandColor : "var(--surface)",
                      borderColor: sortBy === s ? brandColor : "var(--border)",
                      color: sortBy === s ? "white" : "var(--muted)",
                    }}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>

            {/* Product Cards or Drilldown */}
            {selectedProduct ? (
              <div
                className="rounded-2xl p-6 border fade-in"
                style={{ background: "var(--card)", borderColor: brandColor + "44" }}
              >
                <button
                  onClick={() => onSelectProduct(null)}
                  className="text-xs mb-5 flex items-center gap-1 hover:opacity-80 transition"
                  style={{ color: "var(--muted)" }}
                >
                  ← Back to products
                </button>
                <div className="flex flex-col md:flex-row gap-6">
                  {selectedProduct.image_url && (
                    <img
                      src={selectedProduct.image_url}
                      alt={selectedProduct.title}
                      className="w-full md:w-48 h-48 object-contain rounded-xl"
                      style={{ background: "var(--surface)" }}
                    />
                  )}
                  <div className="flex-1">
                    <a
                      href={selectedProduct.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-semibold text-base leading-snug hover:underline"
                      style={{ color: brandColor }}
                    >
                      {selectedProduct.title}
                    </a>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-4">
                      <div>
                        <p className="text-xs mb-1" style={{ color: "var(--muted)" }}>Selling Price</p>
                        <p className="font-bold text-lg">
                          {selectedProduct.selling_price
                            ? `₹${selectedProduct.selling_price.toLocaleString("en-IN")}`
                            : "—"}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs mb-1" style={{ color: "var(--muted)" }}>MRP</p>
                        <p className="font-medium line-through" style={{ color: "var(--muted)" }}>
                          {selectedProduct.mrp
                            ? `₹${selectedProduct.mrp.toLocaleString("en-IN")}`
                            : "—"}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs mb-1" style={{ color: "var(--muted)" }}>Discount</p>
                        <p
                          className="font-bold"
                          style={{ color: (selectedProduct.discount_pct || 0) > 30 ? "#ff6584" : "#43e97b" }}
                        >
                          {selectedProduct.discount_pct
                            ? `${selectedProduct.discount_pct.toFixed(0)}% off`
                            : "—"}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs mb-1" style={{ color: "var(--muted)" }}>Rating</p>
                        <RatingStars rating={selectedProduct.rating} />
                      </div>
                    </div>
                    {selectedProduct.bullets.length > 0 && (
                      <div className="mt-4">
                        <p className="text-xs font-semibold uppercase tracking-wider mb-2" style={{ color: "var(--muted)" }}>
                          Key Features
                        </p>
                        <ul className="space-y-1">
                          {selectedProduct.bullets.map((b, i) => (
                            <li key={i} className="text-xs flex gap-2" style={{ color: "var(--muted)" }}>
                              <span style={{ color: brandColor }}>›</span> {b}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                    <div className="mt-4 flex items-center gap-3 text-xs" style={{ color: "var(--muted)" }}>
                      <span>ASIN: <span className="font-mono" style={{ fontFamily: "JetBrains Mono" }}>{selectedProduct.asin}</span></span>
                      <span>·</span>
                      <span>{selectedProduct.review_count.toLocaleString()} ratings</span>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {filtered.length === 0 ? (
                  <div className="col-span-2 text-center py-12" style={{ color: "var(--muted)" }}>
                    No products match your filters.
                  </div>
                ) : (
                  filtered.map((product) => (
                    <button
                      key={product.asin}
                      onClick={() => onSelectProduct(product)}
                      className="rounded-2xl p-4 border text-left card-hover w-full"
                      style={{ background: "var(--card)", borderColor: "var(--border)" }}
                    >
                      <div className="flex gap-3">
                        {product.image_url && (
                          <img
                            src={product.image_url}
                            alt={product.title}
                            className="w-16 h-16 object-contain rounded-lg flex-shrink-0"
                            style={{ background: "var(--surface)" }}
                          />
                        )}
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-medium leading-snug line-clamp-2" style={{ color: "var(--text)" }}>
                            {product.title}
                          </p>
                          <div className="flex items-center gap-2 mt-2">
                            <span className="font-bold text-sm" style={{ color: brandColor }}>
                              {product.selling_price
                                ? `₹${product.selling_price.toLocaleString("en-IN")}`
                                : "—"}
                            </span>
                            {product.discount_pct && (
                              <span
                                className="text-xs px-1.5 py-0.5 rounded"
                                style={{ background: "#ff658418", color: "#ff6584" }}
                              >
                                {product.discount_pct.toFixed(0)}% off
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-2 mt-1">
                            <RatingStars rating={product.rating} />
                            <span className="text-xs" style={{ color: "var(--muted)" }}>
                              ({product.review_count.toLocaleString()})
                            </span>
                          </div>
                        </div>
                      </div>
                    </button>
                  ))
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
