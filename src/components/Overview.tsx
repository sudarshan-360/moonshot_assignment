"use client";

import { DashboardData, BrandData } from "@/lib/types";
import {
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  Radar,
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Cell,
  CartesianGrid,
  ScatterChart,
  Scatter,
  ZAxis,
} from "recharts";

const BRAND_COLORS: Record<string, string> = {
  Safari: "#6c63ff",
  Skybags: "#ff6584",
  "American Tourister": "#43e97b",
  VIP: "#f7971e",
  Aristocrat: "#38b2ac",
  "Nasher Miles": "#ed8936",
};

function getBrandColor(brand: string, index: number) {
  const fallbacks = ["#6c63ff", "#ff6584", "#43e97b", "#f7971e", "#38b2ac", "#ed8936"];
  return BRAND_COLORS[brand] || fallbacks[index % fallbacks.length];
}

function StatCard({
  label,
  value,
  sub,
  accent,
}: {
  label: string;
  value: string | number;
  sub?: string;
  accent?: string;
}) {
  return (
    <div
      className="rounded-2xl p-5 border card-hover"
      style={{ background: "var(--card)", borderColor: "var(--border)" }}
    >
      <p className="text-xs uppercase tracking-widest mb-2" style={{ color: "var(--muted)" }}>
        {label}
      </p>
      <p className="text-3xl font-bold tracking-tight" style={{ color: accent || "var(--text)" }}>
        {value}
      </p>
      {sub && (
        <p className="text-xs mt-1" style={{ color: "var(--muted)" }}>
          {sub}
        </p>
      )}
    </div>
  );
}

function SentimentBar({ score }: { score: number }) {
  // score is -1 to 1, show as 0-100
  const pct = Math.round(((score + 1) / 2) * 100);
  const color = score > 0.1 ? "#43e97b" : score < -0.05 ? "#ff6584" : "#f7971e";
  return (
    <div className="flex items-center gap-2">
      <div
        className="flex-1 h-1.5 rounded-full overflow-hidden"
        style={{ background: "var(--border)" }}
      >
        <div
          className="h-full rounded-full transition-all duration-500"
          style={{ width: `${pct}%`, background: color }}
        />
      </div>
      <span className="text-xs font-mono w-12 text-right" style={{ color, fontFamily: "JetBrains Mono" }}>
        {score > 0 ? "+" : ""}
        {score.toFixed(2)}
      </span>
    </div>
  );
}

export default function Overview({
  data,
  filteredBrands,
  onSelectBrand,
}: {
  data: DashboardData;
  filteredBrands: BrandData[];
  onSelectBrand: (brand: BrandData) => void;
}) {
  // Price vs Sentiment scatter data
  const scatterData = filteredBrands
    .filter((b) => b.avg_price && b.sentiment_score !== undefined)
    .map((b, i) => ({
      x: b.avg_price!,
      y: b.sentiment_score,
      z: b.total_review_count || 100,
      name: b.brand,
      color: getBrandColor(b.brand, i),
    }));

  // Bar chart: avg price by brand
  const priceBarData = [...filteredBrands]
    .filter((b) => b.avg_price)
    .sort((a, b) => (b.avg_price || 0) - (a.avg_price || 0))
    .map((b, i) => ({
      brand: b.brand.replace(" ", "\n"),
      price: b.avg_price,
      mrp: b.avg_mrp,
      color: getBrandColor(b.brand, i),
    }));

  // Radar: multi-metric comparison (normalized 0-1)
  const maxPrice = Math.max(...filteredBrands.map((b) => b.avg_price || 0));
  const radarData = [
    { metric: "Rating", ...Object.fromEntries(filteredBrands.map((b) => [b.brand, ((b.avg_rating || 0) / 5) * 100])) },
    { metric: "Sentiment", ...Object.fromEntries(filteredBrands.map((b) => [b.brand, ((b.sentiment_score + 1) / 2) * 100])) },
    { metric: "Reviews", ...Object.fromEntries(filteredBrands.map((b) => [b.brand, Math.min((b.total_reviews_scraped / 100) * 100, 100)])) },
    { metric: "Discount", ...Object.fromEntries(filteredBrands.map((b) => [b.brand, b.avg_discount_pct || 0])) },
    { metric: "Value", ...Object.fromEntries(filteredBrands.map((b) => [b.brand, maxPrice ? (1 - (b.avg_price || 0) / maxPrice) * 100 : 50])) },
  ];

  const avgSentiment = data.summary.avg_sentiment;

  return (
    <div className="space-y-8">
      {/* Summary KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard label="Brands Tracked" value={data.summary.total_brands} sub="active brands" accent="var(--accent)" />
        <StatCard
          label="Products Analyzed"
          value={data.summary.total_products}
          sub="across all brands"
        />
        <StatCard
          label="Reviews Processed"
          value={data.summary.total_reviews.toLocaleString()}
          sub="customer reviews"
        />
        <StatCard
          label="Avg Sentiment"
          value={avgSentiment > 0 ? `+${avgSentiment.toFixed(2)}` : avgSentiment.toFixed(2)}
          sub={avgSentiment > 0.05 ? "Overall positive" : "Mixed sentiment"}
          accent={avgSentiment > 0.05 ? "#43e97b" : "#f7971e"}
        />
      </div>

      {/* Brand Cards Row */}
      <div>
        <h2 className="text-sm font-semibold uppercase tracking-widest mb-4" style={{ color: "var(--muted)" }}>
          Brand Scorecards
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredBrands.map((brand, i) => (
            <button
              key={brand.brand}
              onClick={() => onSelectBrand(brand)}
              className="rounded-2xl p-5 border text-left card-hover w-full"
              style={{ background: "var(--card)", borderColor: "var(--border)" }}
            >
              <div className="flex items-start justify-between mb-3">
                <div>
                  <div
                    className="w-2 h-2 rounded-full inline-block mr-2"
                    style={{ background: getBrandColor(brand.brand, i) }}
                  />
                  <span className="font-semibold text-sm">{brand.brand}</span>
                </div>
                <span
                  className="text-xs px-2 py-0.5 rounded-full font-medium"
                  style={{
                    background: getBrandColor(brand.brand, i) + "22",
                    color: getBrandColor(brand.brand, i),
                  }}
                >
                  {brand.price_tier}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-3 mb-4">
                <div>
                  <p className="text-xs" style={{ color: "var(--muted)" }}>Avg Price</p>
                  <p className="font-semibold text-sm">
                    {brand.avg_price ? `₹${brand.avg_price.toLocaleString("en-IN")}` : "N/A"}
                  </p>
                </div>
                <div>
                  <p className="text-xs" style={{ color: "var(--muted)" }}>Rating</p>
                  <p className="font-semibold text-sm">
                    ⭐ {brand.avg_rating?.toFixed(1) || "—"}
                  </p>
                </div>
                <div>
                  <p className="text-xs" style={{ color: "var(--muted)" }}>Discount</p>
                  <p className="font-semibold text-sm">
                    {brand.avg_discount_pct ? `${brand.avg_discount_pct.toFixed(0)}%` : "—"}
                  </p>
                </div>
              </div>

              <div>
                <p className="text-xs mb-1" style={{ color: "var(--muted)" }}>
                  Sentiment ({brand.total_reviews_scraped} reviews)
                </p>
                <SentimentBar score={brand.sentiment_score} />
              </div>

              <div className="mt-3 flex gap-1 flex-wrap">
                {(brand.positive_themes || []).slice(0, 2).map((t) => (
                  <span
                    key={t.theme}
                    className="text-xs px-2 py-0.5 rounded-full"
                    style={{ background: "#43e97b18", color: "#43e97b" }}
                  >
                    ✓ {t.theme}
                  </span>
                ))}
                {(brand.negative_themes || []).slice(0, 1).map((t) => (
                  <span
                    key={t.theme}
                    className="text-xs px-2 py-0.5 rounded-full"
                    style={{ background: "#ff658418", color: "#ff6584" }}
                  >
                    ✕ {t.theme}
                  </span>
                ))}
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Price Bar Chart */}
        <div
          className="rounded-2xl p-6 border"
          style={{ background: "var(--card)", borderColor: "var(--border)" }}
        >
          <h3 className="text-sm font-semibold mb-1">Average Price by Brand</h3>
          <p className="text-xs mb-5" style={{ color: "var(--muted)" }}>
            Selling price vs listed MRP
          </p>
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={priceBarData} barGap={4}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border)" />
              <XAxis dataKey="brand" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => `₹${(v / 1000).toFixed(0)}k`} />
              <Tooltip
                formatter={(value: number) => [`₹${value?.toLocaleString("en-IN")}`, ""]}
                contentStyle={{ background: "var(--card)", border: "1px solid var(--border)", borderRadius: 8 }}
                labelStyle={{ color: "var(--muted)" }}
              />
              <Bar dataKey="mrp" name="MRP" fill="var(--border)" radius={[4, 4, 0, 0]} />
              <Bar dataKey="price" name="Selling Price" radius={[4, 4, 0, 0]}>
                {priceBarData.map((entry, index) => (
                  <Cell key={index} fill={entry.color} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Price vs Sentiment Scatter */}
        <div
          className="rounded-2xl p-6 border"
          style={{ background: "var(--card)", borderColor: "var(--border)" }}
        >
          <h3 className="text-sm font-semibold mb-1">Price vs Sentiment</h3>
          <p className="text-xs mb-5" style={{ color: "var(--muted)" }}>
            Bubble size = review count · Upper-right = best value
          </p>
          <ResponsiveContainer width="100%" height={240}>
            <ScatterChart>
              <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" />
              <XAxis
                dataKey="x"
                name="Price"
                type="number"
                tick={{ fontSize: 11 }}
                tickFormatter={(v) => `₹${(v / 1000).toFixed(0)}k`}
                label={{ value: "Avg Price →", position: "insideBottom", offset: -4, fontSize: 10, fill: "var(--muted)" }}
              />
              <YAxis
                dataKey="y"
                name="Sentiment"
                type="number"
                tick={{ fontSize: 11 }}
                label={{ value: "Sentiment →", angle: -90, position: "insideLeft", fontSize: 10, fill: "var(--muted)" }}
              />
              <ZAxis dataKey="z" range={[60, 400]} />
              <Tooltip
                cursor={{ strokeDasharray: "3 3" }}
                content={({ payload }) => {
                  if (!payload?.length) return null;
                  const d = payload[0].payload;
                  return (
                    <div
                      className="rounded-lg p-3 text-xs border"
                      style={{ background: "var(--card)", borderColor: "var(--border)" }}
                    >
                      <p className="font-semibold mb-1">{d.name}</p>
                      <p style={{ color: "var(--muted)" }}>Price: ₹{d.x?.toLocaleString("en-IN")}</p>
                      <p style={{ color: "var(--muted)" }}>Sentiment: {d.y?.toFixed(3)}</p>
                    </div>
                  );
                }}
              />
              <Scatter data={scatterData} isAnimationActive={false}>
                {scatterData.map((entry, index) => (
                  <Cell key={index} fill={entry.color} fillOpacity={0.8} />
                ))}
              </Scatter>
            </ScatterChart>
          </ResponsiveContainer>
          {/* Legend */}
          <div className="flex flex-wrap gap-3 mt-3">
            {scatterData.map((d) => (
              <span key={d.name} className="flex items-center gap-1 text-xs" style={{ color: "var(--muted)" }}>
                <span className="w-2.5 h-2.5 rounded-full inline-block" style={{ background: d.color }} />
                {d.name}
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* Radar Chart */}
      <div
        className="rounded-2xl p-6 border"
        style={{ background: "var(--card)", borderColor: "var(--border)" }}
      >
        <h3 className="text-sm font-semibold mb-1">Multi-Metric Brand Radar</h3>
        <p className="text-xs mb-5" style={{ color: "var(--muted)" }}>
          Rating · Sentiment · Reviews · Discount dependency · Value index (all normalized)
        </p>
        <div className="flex items-center justify-center">
          <ResponsiveContainer width="100%" height={320}>
            <RadarChart data={radarData}>
              <PolarGrid stroke="var(--border)" />
              <PolarAngleAxis dataKey="metric" tick={{ fontSize: 12, fill: "var(--muted)" }} />
              {filteredBrands.map((brand, i) => (
                <Radar
                  key={brand.brand}
                  name={brand.brand}
                  dataKey={brand.brand}
                  stroke={getBrandColor(brand.brand, i)}
                  fill={getBrandColor(brand.brand, i)}
                  fillOpacity={0.08}
                  strokeWidth={2}
                />
              ))}
              <Tooltip
                contentStyle={{ background: "var(--card)", border: "1px solid var(--border)", borderRadius: 8 }}
              />
            </RadarChart>
          </ResponsiveContainer>
        </div>
        <div className="flex flex-wrap justify-center gap-4 mt-2">
          {filteredBrands.map((b, i) => (
            <span key={b.brand} className="flex items-center gap-1.5 text-xs" style={{ color: "var(--muted)" }}>
              <span className="w-3 h-0.5 inline-block rounded" style={{ background: getBrandColor(b.brand, i) }} />
              {b.brand}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
