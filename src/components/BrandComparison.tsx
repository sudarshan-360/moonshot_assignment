"use client";

import { useState } from "react";
import { BrandData } from "@/lib/types";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  LineChart,
  Line,
  Legend,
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

function getBrandColor(brand: string, i: number) {
  return BRAND_COLORS[brand] || FALLBACKS[i % FALLBACKS.length];
}

type SortKey = "brand" | "avg_price" | "avg_discount_pct" | "avg_rating" | "sentiment_score" | "total_review_count";

export default function BrandComparison({
  brands,
  onSelectBrand,
}: {
  brands: BrandData[];
  onSelectBrand: (brand: BrandData) => void;
}) {
  const [sortKey, setSortKey] = useState<SortKey>("sentiment_score");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
  const [minRating, setMinRating] = useState(0);
  const [priceRange, setPriceRange] = useState<[number, number]>([0, 50000]);
  const [activeMetric, setActiveMetric] = useState<"price" | "discount" | "rating" | "sentiment">("sentiment");

  const handleSort = (key: SortKey) => {
    if (key === sortKey) {
      setSortDir(sortDir === "asc" ? "desc" : "asc");
    } else {
      setSortKey(key);
      setSortDir("desc");
    }
  };

  const filtered = brands
    .filter((b) => (b.avg_rating || 0) >= minRating)
    .filter((b) => {
      const p = b.avg_price || 0;
      return p >= priceRange[0] && p <= priceRange[1];
    });

  const sorted = [...filtered].sort((a, b) => {
    const av = (a[sortKey] as number) || 0;
    const bv = (b[sortKey] as number) || 0;
    return sortDir === "asc" ? av - bv : bv - av;
  });

  const metricConfig = {
    price: {
      label: "Avg Selling Price",
      key: "avg_price" as keyof BrandData,
      format: (v: number) => `₹${v?.toLocaleString("en-IN")}`,
      color: "var(--accent)",
    },
    discount: {
      label: "Avg Discount %",
      key: "avg_discount_pct" as keyof BrandData,
      format: (v: number) => `${v?.toFixed(1)}%`,
      color: "#f7971e",
    },
    rating: {
      label: "Avg Star Rating",
      key: "avg_rating" as keyof BrandData,
      format: (v: number) => `${v?.toFixed(2)} ★`,
      color: "#43e97b",
    },
    sentiment: {
      label: "Sentiment Score",
      key: "sentiment_score" as keyof BrandData,
      format: (v: number) => `${v > 0 ? "+" : ""}${v?.toFixed(3)}`,
      color: "#6c63ff",
    },
  };

  const chartData = sorted.map((b, i) => ({
    name: b.brand,
    value: (b[metricConfig[activeMetric].key] as number) || 0,
    color: getBrandColor(b.brand, i),
  }));

  // Aspect sentiment heatmap data
  const allAspects = Array.from(
    new Set(brands.flatMap((b) => Object.keys(b.aspect_sentiment || {})))
  ).slice(0, 10);

  const ThHeader = ({ col, label }: { col: SortKey; label: string }) => (
    <th
      className="px-4 py-3 text-left text-xs uppercase tracking-wider cursor-pointer select-none hover:opacity-80 transition"
      style={{ color: sortKey === col ? "var(--accent)" : "var(--muted)" }}
      onClick={() => handleSort(col)}
    >
      {label}
      {sortKey === col && (
        <span className="ml-1">{sortDir === "desc" ? "↓" : "↑"}</span>
      )}
    </th>
  );

  return (
    <div className="space-y-8">
      {/* Filters */}
      <div
        className="rounded-2xl p-5 border flex flex-wrap gap-6 items-end"
        style={{ background: "var(--card)", borderColor: "var(--border)" }}
      >
        <div>
          <label className="text-xs uppercase tracking-wider block mb-2" style={{ color: "var(--muted)" }}>
            Min Rating
          </label>
          <div className="flex gap-2">
            {[0, 3, 3.5, 4].map((r) => (
              <button
                key={r}
                onClick={() => setMinRating(r)}
                className="px-3 py-1.5 rounded-lg text-xs font-medium border transition-all"
                style={{
                  background: minRating === r ? "var(--accent)" : "var(--surface)",
                  borderColor: minRating === r ? "var(--accent)" : "var(--border)",
                  color: minRating === r ? "white" : "var(--muted)",
                }}
              >
                {r === 0 ? "All" : `${r}+`} ★
              </button>
            ))}
          </div>
        </div>
        <div>
          <label className="text-xs uppercase tracking-wider block mb-2" style={{ color: "var(--muted)" }}>
            Price Range
          </label>
          <div className="flex gap-2">
            {([
              [0, 50000, "All"],
              [0, 2500, "Budget"],
              [2500, 6000, "Mid"],
              [6000, 50000, "Premium"],
            ] as [number, number, string][]).map(([min, max, label]) => (
              <button
                key={label}
                onClick={() => setPriceRange([min, max])}
                className="px-3 py-1.5 rounded-lg text-xs font-medium border transition-all"
                style={{
                  background:
                    priceRange[0] === min && priceRange[1] === max
                      ? "var(--accent)"
                      : "var(--surface)",
                  borderColor:
                    priceRange[0] === min && priceRange[1] === max
                      ? "var(--accent)"
                      : "var(--border)",
                  color:
                    priceRange[0] === min && priceRange[1] === max ? "white" : "var(--muted)",
                }}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Bar Chart + Toggle */}
      <div
        className="rounded-2xl p-6 border"
        style={{ background: "var(--card)", borderColor: "var(--border)" }}
      >
        <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
          <div>
            <h3 className="text-sm font-semibold">{metricConfig[activeMetric].label}</h3>
            <p className="text-xs mt-0.5" style={{ color: "var(--muted)" }}>
              Click a metric to switch
            </p>
          </div>
          <div className="flex gap-2">
            {(Object.keys(metricConfig) as (keyof typeof metricConfig)[]).map((m) => (
              <button
                key={m}
                onClick={() => setActiveMetric(m)}
                className="px-3 py-1.5 rounded-lg text-xs font-medium border transition-all capitalize"
                style={{
                  background: activeMetric === m ? metricConfig[m].color : "var(--surface)",
                  borderColor: activeMetric === m ? metricConfig[m].color : "var(--border)",
                  color: activeMetric === m ? "white" : "var(--muted)",
                }}
              >
                {m}
              </button>
            ))}
          </div>
        </div>
        <ResponsiveContainer width="100%" height={240}>
          <BarChart data={chartData} barSize={40}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border)" />
            <XAxis dataKey="name" tick={{ fontSize: 11 }} />
            <YAxis
              tick={{ fontSize: 11 }}
              tickFormatter={(v) =>
                activeMetric === "price"
                  ? `₹${(v / 1000).toFixed(0)}k`
                  : activeMetric === "discount"
                  ? `${v}%`
                  : String(v)
              }
            />
            <Tooltip
              formatter={(v: number) => [metricConfig[activeMetric].format(v), metricConfig[activeMetric].label]}
              contentStyle={{ background: "var(--card)", border: "1px solid var(--border)", borderRadius: 8 }}
            />
            <Bar dataKey="value" radius={[6, 6, 0, 0]}>
              {chartData.map((entry, index) => (
                <Cell key={index} fill={entry.color} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* Sortable Comparison Table */}
      <div
        className="rounded-2xl border overflow-hidden"
        style={{ background: "var(--card)", borderColor: "var(--border)" }}
      >
        <div className="px-6 py-4 border-b" style={{ borderColor: "var(--border)" }}>
          <h3 className="text-sm font-semibold">Detailed Brand Comparison</h3>
          <p className="text-xs mt-0.5" style={{ color: "var(--muted)" }}>
            Click headers to sort · Click brand name to view products
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead style={{ background: "var(--surface)" }}>
              <tr>
                <ThHeader col="brand" label="Brand" />
                <ThHeader col="avg_price" label="Avg Price" />
                <ThHeader col="avg_discount_pct" label="Discount" />
                <ThHeader col="avg_rating" label="Rating" />
                <ThHeader col="total_review_count" label="Reviews" />
                <ThHeader col="sentiment_score" label="Sentiment" />
                <th className="px-4 py-3 text-left text-xs uppercase tracking-wider" style={{ color: "var(--muted)" }}>
                  Tier
                </th>
                <th className="px-4 py-3 text-left text-xs uppercase tracking-wider" style={{ color: "var(--muted)" }}>
                  Top Win / Pain
                </th>
              </tr>
            </thead>
            <tbody>
              {sorted.map((brand, i) => {
                const color = getBrandColor(brand.brand, i);
                const sentimentColor =
                  brand.sentiment_score > 0.1
                    ? "#43e97b"
                    : brand.sentiment_score < -0.05
                    ? "#ff6584"
                    : "#f7971e";
                return (
                  <tr
                    key={brand.brand}
                    className="border-t transition-colors hover:bg-white/5 cursor-pointer"
                    style={{ borderColor: "var(--border)" }}
                    onClick={() => onSelectBrand(brand)}
                  >
                    <td className="px-4 py-4">
                      <div className="flex items-center gap-2">
                        <span className="w-2.5 h-2.5 rounded-full" style={{ background: color }} />
                        <span className="font-medium text-sm">{brand.brand}</span>
                      </div>
                    </td>
                    <td className="px-4 py-4 text-sm">
                      {brand.avg_price
                        ? `₹${brand.avg_price.toLocaleString("en-IN")}`
                        : "—"}
                    </td>
                    <td className="px-4 py-4 text-sm">
                      {brand.avg_discount_pct ? (
                        <span
                          className="px-2 py-0.5 rounded text-xs font-medium"
                          style={{
                            background:
                              brand.avg_discount_pct > 40
                                ? "#ff658422"
                                : brand.avg_discount_pct > 25
                                ? "#f7971e22"
                                : "#43e97b22",
                            color:
                              brand.avg_discount_pct > 40
                                ? "#ff6584"
                                : brand.avg_discount_pct > 25
                                ? "#f7971e"
                                : "#43e97b",
                          }}
                        >
                          {brand.avg_discount_pct.toFixed(0)}% off
                        </span>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className="px-4 py-4 text-sm">
                      <span className="flex items-center gap-1">
                        <span style={{ color: "#f7971e" }}>★</span>
                        {brand.avg_rating?.toFixed(2) || "—"}
                      </span>
                    </td>
                    <td className="px-4 py-4 text-sm" style={{ color: "var(--muted)" }}>
                      {brand.total_review_count.toLocaleString()}
                    </td>
                    <td className="px-4 py-4">
                      <span
                        className="font-mono text-sm font-medium"
                        style={{ color: sentimentColor, fontFamily: "JetBrains Mono" }}
                      >
                        {brand.sentiment_score > 0 ? "+" : ""}
                        {brand.sentiment_score.toFixed(3)}
                      </span>
                    </td>
                    <td className="px-4 py-4">
                      <span
                        className="text-xs px-2 py-0.5 rounded-full"
                        style={{ background: color + "22", color }}
                      >
                        {brand.price_tier}
                      </span>
                    </td>
                    <td className="px-4 py-4">
                      <div className="space-y-1">
                        {(brand.positive_themes || []).slice(0, 1).map((t) => (
                          <div
                            key={t.theme}
                            className="text-xs px-2 py-0.5 rounded-full inline-block mr-1"
                            style={{ background: "#43e97b18", color: "#43e97b" }}
                          >
                            ✓ {t.theme.slice(0, 20)}
                          </div>
                        ))}
                        {(brand.negative_themes || []).slice(0, 1).map((t) => (
                          <div
                            key={t.theme}
                            className="text-xs px-2 py-0.5 rounded-full inline-block"
                            style={{ background: "#ff658418", color: "#ff6584" }}
                          >
                            ✕ {t.theme.slice(0, 20)}
                          </div>
                        ))}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Aspect Sentiment Heatmap */}
      {allAspects.length > 0 && (
        <div
          className="rounded-2xl p-6 border"
          style={{ background: "var(--card)", borderColor: "var(--border)" }}
        >
          <h3 className="text-sm font-semibold mb-1">Aspect-Level Sentiment Heatmap</h3>
          <p className="text-xs mb-5" style={{ color: "var(--muted)" }}>
            Green = positive · Red = negative · Grey = not mentioned
          </p>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr>
                  <th className="text-left py-2 px-3" style={{ color: "var(--muted)" }}>
                    Aspect
                  </th>
                  {sorted.map((b, i) => (
                    <th
                      key={b.brand}
                      className="py-2 px-3 text-center"
                      style={{ color: getBrandColor(b.brand, i) }}
                    >
                      {b.brand.split(" ")[0]}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {allAspects.map((aspect) => (
                  <tr key={aspect} className="border-t" style={{ borderColor: "var(--border)" }}>
                    <td className="py-2 px-3 capitalize" style={{ color: "var(--muted)" }}>
                      {aspect}
                    </td>
                    {sorted.map((b) => {
                      const score = b.aspect_sentiment?.[aspect];
                      if (score === undefined) {
                        return (
                          <td key={b.brand} className="py-2 px-3 text-center text-center">
                            <span className="text-lg" style={{ color: "var(--border)" }}>
                              —
                            </span>
                          </td>
                        );
                      }
                      const bg =
                        score > 0.1
                          ? `rgba(67,233,123,${Math.min(score * 1.5, 0.5)})`
                          : score < -0.05
                          ? `rgba(255,101,132,${Math.min(Math.abs(score) * 1.5, 0.5)})`
                          : "rgba(247,151,30,0.15)";
                      const color =
                        score > 0.1 ? "#43e97b" : score < -0.05 ? "#ff6584" : "#f7971e";
                      return (
                        <td key={b.brand} className="py-2 px-3 text-center">
                          <span
                            className="inline-block px-2 py-0.5 rounded text-xs font-mono"
                            style={{ background: bg, color, fontFamily: "JetBrains Mono" }}
                          >
                            {score > 0 ? "+" : ""}
                            {score.toFixed(2)}
                          </span>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
