"use client";

import { AgentInsight, BrandData } from "@/lib/types";
import AIChat from "./AIChat";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
  ReferenceLine,
} from "recharts";

const TYPE_STYLES: Record<
  string,
  { bg: string; border: string; badge: string; text: string }
> = {
  winner: {
    bg: "#43e97b0d",
    border: "#43e97b33",
    badge: "#43e97b22",
    text: "#43e97b",
  },
  anomaly: {
    bg: "#6c63ff0d",
    border: "#6c63ff33",
    badge: "#6c63ff22",
    text: "#6c63ff",
  },
  warning: {
    bg: "#f7971e0d",
    border: "#f7971e33",
    badge: "#f7971e22",
    text: "#f7971e",
  },
  risk: {
    bg: "#ff65840d",
    border: "#ff658433",
    badge: "#ff658422",
    text: "#ff6584",
  },
  strategy: {
    bg: "#38b2ac0d",
    border: "#38b2ac33",
    badge: "#38b2ac22",
    text: "#38b2ac",
  },
};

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

export default function AgentInsights({
  insights,
  brands,
}: {
  insights: AgentInsight[];
  brands: BrandData[];
}) {
  // Value-for-money: sentiment / normalized price
  const maxPrice = Math.max(...brands.map((b) => b.avg_price || 1));
  const valueData = brands
    .filter((b) => b.avg_price && b.sentiment_score !== undefined)
    .map((b, i) => ({
      name: b.brand,
      value: parseFloat(
        (((b.sentiment_score + 1) / 2) / ((b.avg_price || 1) / maxPrice)).toFixed(3)
      ),
      sentiment: b.sentiment_score,
      price: b.avg_price,
      color: getBrandColor(b.brand, i),
    }))
    .sort((a, b) => b.value - a.value);

  // Discount reliance
  const discountData = [...brands]
    .filter((b) => b.avg_discount_pct !== null)
    .sort((a, b) => (b.avg_discount_pct || 0) - (a.avg_discount_pct || 0))
    .map((b, i) => ({
      name: b.brand,
      discount: b.avg_discount_pct || 0,
      rating: b.avg_rating || 0,
      color: getBrandColor(b.brand, i),
    }));

  if (insights.length === 0) {
    return (
      <div className="text-center py-20" style={{ color: "var(--muted)" }}>
        <div className="text-4xl mb-4">✦</div>
        <p className="text-sm">
          No agent insights yet. Run the scraper and analyzer to generate insights.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Header */}
      <div>
        <h2 className="text-xl font-bold tracking-tight">Agent Insights</h2>
        <p className="text-sm mt-1" style={{ color: "var(--muted)" }}>
          {insights.length} non-obvious conclusions automatically derived from scraped data
        </p>
      </div>

      {/* Insight Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {insights.map((insight, i) => {
          const style = TYPE_STYLES[insight.type] || TYPE_STYLES.anomaly;
          return (
            <div
              key={i}
              className="rounded-2xl p-5 border fade-in"
              style={{
                background: style.bg,
                borderColor: style.border,
                animationDelay: `${i * 60}ms`,
              }}
            >
              <div className="flex items-start gap-3">
                <span className="text-2xl flex-shrink-0">{insight.icon}</span>
                <div>
                  <div className="flex items-center gap-2 mb-2">
                    <span
                      className="text-xs px-2 py-0.5 rounded-full font-medium capitalize"
                      style={{ background: style.badge, color: style.text }}
                    >
                      {insight.type}
                    </span>
                  </div>
                  <h3 className="font-semibold text-sm leading-snug mb-2">{insight.title}</h3>
                  <p className="text-xs leading-relaxed" style={{ color: "var(--muted)" }}>
                    {insight.detail}
                  </p>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Value-for-Money Chart */}
      <div
        className="rounded-2xl p-6 border"
        style={{ background: "var(--card)", borderColor: "var(--border)" }}
      >
        <h3 className="text-sm font-semibold mb-1">Value-for-Money Index</h3>
        <p className="text-xs mb-5" style={{ color: "var(--muted)" }}>
          Sentiment quality adjusted for price — higher is better value
        </p>
        <ResponsiveContainer width="100%" height={200}>
          <BarChart data={valueData} barSize={36}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border)" />
            <XAxis dataKey="name" tick={{ fontSize: 11 }} />
            <YAxis tick={{ fontSize: 11 }} />
            <Tooltip
              content={({ payload }) => {
                if (!payload?.length) return null;
                const d = payload[0].payload;
                return (
                  <div
                    className="rounded-lg p-3 text-xs border"
                    style={{ background: "var(--card)", borderColor: "var(--border)" }}
                  >
                    <p className="font-semibold mb-1">{d.name}</p>
                    <p style={{ color: "var(--muted)" }}>Value Index: {d.value}</p>
                    <p style={{ color: "var(--muted)" }}>
                      Sentiment: {d.sentiment > 0 ? "+" : ""}
                      {d.sentiment?.toFixed(3)}
                    </p>
                    <p style={{ color: "var(--muted)" }}>
                      Avg Price: ₹{d.price?.toLocaleString("en-IN")}
                    </p>
                  </div>
                );
              }}
            />
            <Bar dataKey="value" name="Value Index" radius={[6, 6, 0, 0]}>
              {valueData.map((entry, index) => (
                <Cell key={index} fill={entry.color} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* Discount vs Rating */}
      <div
        className="rounded-2xl p-6 border"
        style={{ background: "var(--card)", borderColor: "var(--border)" }}
      >
        <h3 className="text-sm font-semibold mb-1">Discount Reliance vs Customer Rating</h3>
        <p className="text-xs mb-5" style={{ color: "var(--muted)" }}>
          Brands with high discounts and lower ratings may be compensating for weak brand equity
        </p>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b" style={{ borderColor: "var(--border)" }}>
                {["Brand", "Avg Discount", "Avg Rating", "Discount-Quality Verdict"].map((h) => (
                  <th
                    key={h}
                    className="text-left py-2 px-4 text-xs uppercase tracking-wider"
                    style={{ color: "var(--muted)" }}
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {discountData.map((d, i) => {
                const isHighDiscount = d.discount > 40;
                const isLowRating = d.rating < 4.0;
                const verdict =
                  isHighDiscount && isLowRating
                    ? { label: "⚠ Discount-dependent", color: "#ff6584" }
                    : isHighDiscount && !isLowRating
                    ? { label: "◈ Volume strategy", color: "#f7971e" }
                    : !isHighDiscount && d.rating >= 4.0
                    ? { label: "✓ Strong equity", color: "#43e97b" }
                    : { label: "○ Balanced", color: "var(--muted)" };
                return (
                  <tr key={d.name} className="border-b" style={{ borderColor: "var(--border)" }}>
                    <td className="py-3 px-4">
                      <span className="flex items-center gap-2">
                        <span className="w-2.5 h-2.5 rounded-full" style={{ background: d.color }} />
                        {d.name}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className="px-2 py-0.5 rounded text-xs font-medium"
                        style={{
                          background: isHighDiscount ? "#ff658418" : "#43e97b18",
                          color: isHighDiscount ? "#ff6584" : "#43e97b",
                        }}
                      >
                        {d.discount.toFixed(0)}% off
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <span className="flex items-center gap-1">
                        <span style={{ color: "#f7971e" }}>★</span>
                        {d.rating.toFixed(2)}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <span className="text-xs font-medium" style={{ color: verdict.color }}>
                        {verdict.label}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* AI Chat panel */}
      <div>
        <h3 className="text-sm font-semibold mb-1">Ask Claude About the Data</h3>
        <p className="text-xs mb-4" style={{ color: "var(--muted)" }}>
          Claude reads the real scraped metrics and review summaries to answer your questions
        </p>
        <AIChat />
      </div>

      {/* Summary note */}
      <div
        className="rounded-2xl p-5 border text-xs"
        style={{
          background: "var(--surface)",
          borderColor: "var(--border)",
          color: "var(--muted)",
          lineHeight: 1.7,
        }}
      >
        <p className="font-semibold mb-1" style={{ color: "var(--text)" }}>
          ✦ Methodology Note
        </p>
        Agent Insights and review synthesis are generated by <strong style={{color:"var(--text)"}}>Claude (claude-sonnet-4)</strong> reading
        actual scraped Amazon India reviews. Per-review scoring uses VADER for speed.
        Aspect detection uses keyword matching across 10 dimensions.
        Value-for-money index = normalized_sentiment / normalized_price.
      </div>
    </div>
  );
}
