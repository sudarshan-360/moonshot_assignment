# Moonshot — Luggage Brand Intelligence Dashboard

> Competitive intelligence dashboard for luggage brands on Amazon India.  
> Real browser scraping (Playwright) → VADER sentiment → interactive Next.js dashboard.

---

## Stack

| Layer | Tech |
|---|---|
| Scraper | Python + Playwright (real Chromium browser) |
| Sentiment | VADER Sentiment |
| API | Next.js 14 App Router |
| Frontend | Next.js + TypeScript + Tailwind CSS |
| Charts | Recharts |

---

## Quick Start

### Step 1 — Dashboard (works immediately with sample data)

```bash
npm install
npm run dev
```

Open http://localhost:3000 — the bundled `scraper/data/analysis.json` loads instantly.

---

### Step 2 — Scrape real Amazon India data

```bash
cd scraper

# Install Python deps
pip install -r requirements.txt

# Install Chromium browser (one-time, ~150MB)
playwright install chromium

# Run scraper (20–40 min for all 6 brands)
python scrape.py

# Run sentiment analysis
python analyze.py
```

Then refresh http://localhost:3000 — the dashboard updates automatically.

---

## Why Playwright?

Amazon India aggressively blocks `requests`-based scrapers with 503 errors.  
Playwright launches a real Chromium browser that:
- Runs JavaScript (required for Amazon's dynamic pricing)
- Sends genuine browser fingerprints (User-Agent, platform, language)
- Masks automation signals (`navigator.webdriver = undefined`)
- Uses human-like scroll delays between requests

---

## Project Structure

```
moonshot-dashboard/
├── scraper/
│   ├── scrape.py              # Playwright scraper (real browser)
│   ├── analyze.py             # VADER sentiment + theme extraction
│   ├── requirements.txt
│   └── data/
│       ├── analysis.json      # Pre-built sample data (dashboard ready)
│       ├── raw_products.json  # Generated after scrape.py
│       └── raw_reviews.json   # Generated after scrape.py
├── src/
│   ├── app/
│   │   ├── page.tsx           # Main dashboard shell + tab routing
│   │   ├── layout.tsx
│   │   ├── globals.css
│   │   └── api/data/route.ts  # Serves analysis.json to the frontend
│   ├── components/
│   │   ├── Overview.tsx       # KPIs, scatter, radar, brand scorecards
│   │   ├── BrandComparison.tsx # Sortable table, heatmap, metric toggle
│   │   ├── ProductDrilldown.tsx # Product grid, search, product detail
│   │   └── AgentInsights.tsx  # Auto insights, value index, discount table
│   └── lib/types.ts
├── package.json
└── README.md
```

---

## Dashboard Views

### Overview
- KPI cards: brands tracked, products, reviews, avg sentiment
- Brand scorecards with live sentiment bars and top themes
- Price bar chart (selling vs MRP per brand)
- Price vs Sentiment scatter (bubble = review volume)
- Multi-metric radar (rating · sentiment · discount · value)

### Brand Comparison
- Filter by min rating and price tier (Budget / Mid / Premium)
- Toggle metric bar chart: price / discount / rating / sentiment
- Sortable comparison table — click any header to sort
- Aspect-level sentiment heatmap (10 dimensions × 6 brands)

### Product Drilldown
- Switch brands via tabs
- Search + sort products (rating / price / reviews / discount)
- Click any product → full detail: image, price, features, ASIN

### Agent Insights
- 7 auto-generated non-obvious conclusions
- Value-for-money index (sentiment ÷ normalized price)
- Discount reliance vs quality verdict table

---

## Sentiment Methodology

- **Engine**: VADER (compound score −1 to +1)
- **Per-brand score**: mean compound across all scraped reviews
- **Aspects detected**: wheels, handle, zipper, material, size, weight, durability, locks, aesthetics, price/value
- **Theme extraction**: phrase frequency matching + sentence-level VADER scoring
- **Agent Insights**: rule-based anomaly and pattern detection

---

## Limitations

- Amazon may show CAPTCHAs — the scraper detects them and pauses 35s then retries
- If blocked repeatedly, run at off-peak hours or use a VPN
- Review count shown in `total_review_count` is Amazon's listed count; `total_reviews_scraped` is the actual scraped sample
- Data freshness depends on when `scrape.py` was last run

---

## Bonus Features

- [x] Aspect-level sentiment (10 product dimensions)
- [x] Value-for-money index (sentiment adjusted by price band)
- [x] Anomaly detection (durability complaints despite high ratings, sentiment-rating divergence)
- [x] 7 Agent Insights (auto-generated non-obvious conclusions)
- [x] Discount dependency analysis with brand verdicts
- [x] Price vs Sentiment bubble scatter chart
