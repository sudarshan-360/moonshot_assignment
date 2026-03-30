"use client";

import { useEffect, useState } from "react";
import { DashboardData, BrandData, Product } from "@/lib/types";
import Overview from "@/components/Overview";
import BrandComparison from "@/components/BrandComparison";
import ProductDrilldown from "@/components/ProductDrilldown";
import AgentInsights from "@/components/AgentInsights";
import clsx from "clsx";

type Tab = "overview" | "compare" | "products" | "insights";

export default function Home() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<Tab>("overview");
  const [selectedBrands, setSelectedBrands] = useState<string[]>([]);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [selectedBrandForDrilldown, setSelectedBrandForDrilldown] = useState<BrandData | null>(null);

  useEffect(() => {
    fetch("/api/data")
      .then((r) => r.json())
      .then((d) => {
        if (d.error) {
          setError(d.error);
        } else {
          setData(d);
          setSelectedBrands(d.brands.map((b: BrandData) => b.brand));
        }
        setLoading(false);
      })
      .catch(() => {
        setError("Failed to fetch data. Make sure the Next.js server is running.");
        setLoading(false);
      });
  }, []);

  const tabs: { id: Tab; label: string; icon: string }[] = [
    { id: "overview", label: "Overview", icon: "◉" },
    { id: "compare", label: "Brand Compare", icon: "⇄" },
    { id: "products", label: "Products", icon: "▦" },
    { id: "insights", label: "Agent Insights", icon: "✦" },
  ];

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ background: "var(--bg)" }}>
        <div className="text-center space-y-4">
          <div className="text-4xl animate-spin inline-block">◌</div>
          <p className="text-lg" style={{ color: "var(--muted)" }}>
            Loading intelligence data...
          </p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center p-8" style={{ background: "var(--bg)" }}>
        <div
          className="max-w-xl w-full rounded-2xl p-8 border"
          style={{ background: "var(--card)", borderColor: "var(--border)" }}
        >
          <div className="text-3xl mb-4">⚠️</div>
          <h2 className="text-xl font-semibold mb-3">Data Not Found</h2>
          <p className="text-sm mb-6" style={{ color: "var(--muted)" }}>
            Run the Python scraper first to generate data:
          </p>
          <pre
            className="text-xs p-4 rounded-xl overflow-x-auto"
            style={{ background: "var(--surface)", color: "#43e97b", fontFamily: "JetBrains Mono, monospace" }}
          >
            {`cd scraper
pip install -r requirements.txt
python scrape.py
python analyze.py`}
          </pre>
          <p className="text-xs mt-4" style={{ color: "var(--muted)" }}>
            Then restart the Next.js server and refresh.
          </p>
        </div>
      </div>
    );
  }

  if (!data) return null;

  const filteredBrands = data.brands.filter((b) => selectedBrands.includes(b.brand));

  return (
    <div className="min-h-screen" style={{ background: "var(--bg)" }}>
      {/* Header */}
      <header
        className="sticky top-0 z-50 border-b"
        style={{ background: "rgba(10,10,15,0.92)", borderColor: "var(--border)", backdropFilter: "blur(12px)" }}
      >
        <div className="max-w-screen-2xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div
              className="w-8 h-8 rounded-lg flex items-center justify-center text-sm font-bold"
              style={{ background: "var(--accent)" }}
            >
              M
            </div>
            <div>
              <h1 className="text-base font-semibold tracking-tight leading-none">Moonshot Intelligence</h1>
              <p className="text-xs mt-0.5" style={{ color: "var(--muted)" }}>
                Amazon India · Luggage Brands
              </p>
            </div>
          </div>

          {/* Brand Filter Pills */}
          <div className="hidden md:flex items-center gap-2 flex-wrap">
            {data.brands.map((b) => (
              <button
                key={b.brand}
                onClick={() =>
                  setSelectedBrands((prev) =>
                    prev.includes(b.brand) ? prev.filter((x) => x !== b.brand) : [...prev, b.brand]
                  )
                }
                className={clsx(
                  "px-3 py-1 rounded-full text-xs font-medium transition-all border",
                  selectedBrands.includes(b.brand)
                    ? "border-transparent"
                    : "border-transparent opacity-40"
                )}
                style={{
                  background: selectedBrands.includes(b.brand)
                    ? BRAND_COLORS[b.brand] + "33"
                    : "var(--surface)",
                  color: selectedBrands.includes(b.brand) ? BRAND_COLORS[b.brand] : "var(--muted)",
                  borderColor: selectedBrands.includes(b.brand) ? BRAND_COLORS[b.brand] + "66" : "transparent",
                }}
              >
                {b.brand}
              </button>
            ))}
          </div>

          <div className="text-xs" style={{ color: "var(--muted)", fontFamily: "JetBrains Mono, monospace" }}>
            {data.summary.total_reviews.toLocaleString()} reviews · {data.summary.total_products} products
          </div>
        </div>

        {/* Tabs */}
        <div className="max-w-screen-2xl mx-auto px-6">
          <div className="flex gap-0">
            {tabs.map((t) => (
              <button
                key={t.id}
                onClick={() => setActiveTab(t.id)}
                className={clsx(
                  "px-5 py-3 text-sm font-medium transition-all border-b-2",
                  activeTab === t.id
                    ? "border-accent"
                    : "border-transparent hover:border-gray-600"
                )}
                style={{
                  borderBottomColor: activeTab === t.id ? "var(--accent)" : undefined,
                  color: activeTab === t.id ? "var(--text)" : "var(--muted)",
                }}
              >
                <span className="mr-2">{t.icon}</span>
                {t.label}
                {t.id === "insights" && data.agent_insights.length > 0 && (
                  <span
                    className="ml-2 px-1.5 py-0.5 rounded text-xs"
                    style={{ background: "var(--accent)", color: "white", fontSize: "10px" }}
                  >
                    {data.agent_insights.length}
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-screen-2xl mx-auto px-6 py-8 fade-in">
        {activeTab === "overview" && (
          <Overview
            data={data}
            filteredBrands={filteredBrands}
            onSelectBrand={(brand) => {
              setSelectedBrandForDrilldown(brand);
              setActiveTab("products");
            }}
          />
        )}
        {activeTab === "compare" && (
          <BrandComparison
            brands={filteredBrands}
            onSelectBrand={(brand) => {
              setSelectedBrandForDrilldown(brand);
              setActiveTab("products");
            }}
          />
        )}
        {activeTab === "products" && (
          <ProductDrilldown
            brands={filteredBrands}
            initialBrand={selectedBrandForDrilldown}
            selectedProduct={selectedProduct}
            onSelectProduct={setSelectedProduct}
          />
        )}
        {activeTab === "insights" && (
          <AgentInsights insights={data.agent_insights} brands={filteredBrands} />
        )}
      </main>

      {/* Footer */}
      <footer
        className="border-t mt-16 py-6 text-center text-xs"
        style={{ borderColor: "var(--border)", color: "var(--muted)" }}
      >
        Moonshot Intelligence · Amazon India Luggage Brands · Data scraped via Python · Sentiment via VADER
      </footer>
    </div>
  );
}

export const BRAND_COLORS: Record<string, string> = {
  Safari: "#6c63ff",
  Skybags: "#ff6584",
  "American Tourister": "#43e97b",
  VIP: "#f7971e",
  Aristocrat: "#38b2ac",
  "Nasher Miles": "#ed8936",
};
