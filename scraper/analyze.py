"""
Sentiment Analysis + AI Theme Extraction via Claude API
Reads raw scraped data, uses Claude to synthesize reviews, then produces analysis.json
"""

import json
import os
import re
import time
from collections import defaultdict, Counter
from vaderSentiment.vaderSentiment import SentimentIntensityAnalyzer
import anthropic

DATA_DIR = os.path.join(os.path.dirname(__file__), "data")
client = anthropic.Anthropic()   # reads ANTHROPIC_API_KEY from env

# ─── VADER (fast per-review scoring) ───────────────────────────────────────────

analyzer = SentimentIntensityAnalyzer()

def vader_score(text: str) -> float:
    return analyzer.polarity_scores(text)["compound"]

def classify(score: float) -> str:
    if score >= 0.05:  return "positive"
    if score <= -0.05: return "negative"
    return "neutral"


# ─── Aspect keywords ────────────────────────────────────────────────────────────

ASPECTS = {
    "wheels":     ["wheel","wheels","spinner","rolling","caster","glide","360"],
    "handle":     ["handle","handles","telescopic","grip","trolley handle","retractable"],
    "zipper":     ["zipper","zip","closure","lock","latch","buckle","fastener"],
    "material":   ["material","polycarbonate","ABS","hard shell","shell","fabric","nylon","exterior"],
    "size":       ["size","capacity","spacious","cabin","check-in","compartment","packing"],
    "weight":     ["weight","lightweight","heavy","light","kg","kilograms"],
    "durability": ["durable","durability","sturdy","strong","broke","broken","cracked","damaged","flimsy"],
    "locks":      ["lock","locks","TSA","combination","secure","security"],
    "aesthetics": ["look","design","color","colour","stylish","attractive","sleek","beautiful"],
    "price_value":["price","value","worth","affordable","expensive","cheap","budget","overpriced"],
}

def aspect_sentiment(reviews: list[dict]) -> dict[str, float]:
    scores = defaultdict(list)
    for rev in reviews:
        text = rev.get("body","").lower()
        for asp, kws in ASPECTS.items():
            for kw in kws:
                if kw in text:
                    sentences = re.split(r"[.!?]", rev.get("body",""))
                    relevant = " ".join(s for s in sentences if kw in s.lower())
                    scores[asp].append(vader_score(relevant or rev.get("body","")))
                    break
    return {k: round(sum(v)/len(v), 3) for k,v in scores.items() if v}


# ─── Claude: review synthesis per brand ────────────────────────────────────────

def claude_synthesize_brand(brand: str, reviews: list[dict]) -> dict:
    """
    Ask Claude to read up to 80 real reviews and return:
      - positive_themes (list of str with counts)
      - negative_themes (list of str with counts)
      - summary (2-3 sentence brand verdict)
      - aspect_notes (dict of aspect -> short observation)
    """
    if not reviews:
        return {"positive_themes":[], "negative_themes":[], "summary":"", "aspect_notes":{}}

    # Take a representative sample (newest + a spread)
    sample = reviews[:80]
    review_text = "\n\n".join(
        f"[{r['stars']}★ | {'Verified' if r.get('verified') else 'Unverified'}]\n"
        f"Title: {r.get('title','')}\n"
        f"Body: {r.get('body','')}"
        for r in sample
    )

    prompt = f"""You are analyzing Amazon India customer reviews for the luggage brand "{brand}".

Here are {len(sample)} real customer reviews:

{review_text}

Return ONLY a valid JSON object (no markdown, no explanation) with exactly this structure:
{{
  "positive_themes": [
    {{"theme": "short phrase describing what customers love", "count": <integer>}},
    ...
  ],
  "negative_themes": [
    {{"theme": "short phrase describing a complaint", "count": <integer>}},
    ...
  ],
  "summary": "2-3 sentence verdict: what is this brand's key strength, main weakness, and who should buy it.",
  "aspect_notes": {{
    "wheels": "one sentence observation from reviews, or null",
    "handle": "...",
    "zipper": "...",
    "material": "...",
    "durability": "...",
    "price_value": "..."
  }}
}}

Rules:
- positive_themes: 5-8 items, each a genuine phrase from the reviews (e.g. "smooth 360-degree wheels")
- negative_themes: 3-6 items, only real complaints that appear multiple times
- count = approximate number of reviews mentioning that theme
- Keep all text concise and factual — no marketing language
- Base everything ONLY on what's in the reviews above"""

    try:
        response = client.messages.create(
            model="claude-sonnet-4-20250514",
            max_tokens=1000,
            messages=[{"role": "user", "content": prompt}]
        )
        raw = response.content[0].text.strip()
        # Strip markdown fences if present
        raw = re.sub(r"^```json\s*|```$", "", raw.strip(), flags=re.MULTILINE).strip()
        return json.loads(raw)
    except json.JSONDecodeError as e:
        print(f"  [!] JSON parse error for {brand}: {e}")
        return {"positive_themes":[], "negative_themes":[], "summary":"", "aspect_notes":{}}
    except Exception as e:
        print(f"  [!] Claude API error for {brand}: {e}")
        return {"positive_themes":[], "negative_themes":[], "summary":"", "aspect_notes":{}}


# ─── Claude: Agent Insights across all brands ──────────────────────────────────

def claude_agent_insights(brand_summaries: list[dict]) -> list[dict]:
    """
    Give Claude all brand metrics + summaries and ask for non-obvious insights.
    """
    brands_text = json.dumps([{
        "brand": b["brand"],
        "avg_price": b["avg_price"],
        "avg_discount_pct": b["avg_discount_pct"],
        "avg_rating": b["avg_rating"],
        "sentiment_score": b["sentiment_score"],
        "price_tier": b["price_tier"],
        "total_review_count": b["total_review_count"],
        "total_reviews_scraped": b["total_reviews_scraped"],
        "summary": b.get("ai_summary",""),
        "positive_themes": [t["theme"] for t in b.get("positive_themes",[])[:5]],
        "negative_themes": [t["theme"] for t in b.get("negative_themes",[])[:5]],
        "aspect_sentiment": b.get("aspect_sentiment",{}),
    } for b in brand_summaries], indent=2)

    prompt = f"""You are a strategic analyst producing a competitive intelligence report on luggage brands selling on Amazon India.

Here is structured data extracted from real customer reviews and product listings:

{brands_text}

Generate exactly 6 non-obvious insights that a product manager or brand strategist would find valuable.
Go beyond "Brand X has the highest rating". Identify:
- Surprising contradictions (e.g. high ratings but negative sentiment text)
- Discount dependency patterns and what they signal about brand equity
- Which brand is winning and WHY (specific reasons from review themes)
- Risks hidden in the data
- Value-for-money anomalies
- Aspect-level winners (e.g. one brand dominates on wheels but fails on zippers)

Return ONLY valid JSON (no markdown):
[
  {{
    "type": "winner" | "anomaly" | "warning" | "risk" | "strategy",
    "icon": "<single emoji>",
    "title": "Sharp, specific one-line finding (max 12 words)",
    "detail": "2-3 sentences with specific numbers and brand names. Be concrete, not generic."
  }},
  ...
]"""

    try:
        response = client.messages.create(
            model="claude-sonnet-4-20250514",
            max_tokens=1500,
            messages=[{"role": "user", "content": prompt}]
        )
        raw = response.content[0].text.strip()
        raw = re.sub(r"^```json\s*|```$", "", raw.strip(), flags=re.MULTILINE).strip()
        return json.loads(raw)
    except Exception as e:
        print(f"  [!] Claude insights error: {e}")
        return []


# ─── Per-brand analysis ─────────────────────────────────────────────────────────

def analyze_brand(brand: str, products: list[dict], reviews: list[dict]) -> dict | None:
    if not products:
        return None

    prices     = [p["selling_price"] for p in products if p.get("selling_price")]
    mrps       = [p["mrp"]           for p in products if p.get("mrp")]
    discounts  = [p["discount_pct"]  for p in products if p.get("discount_pct") is not None]
    ratings    = [p["rating"]        for p in products if p.get("rating")]
    rev_counts = [p["review_count"]  for p in products if p.get("review_count")]

    avg_price    = round(sum(prices)/len(prices),    0) if prices    else None
    avg_mrp      = round(sum(mrps)/len(mrps),        0) if mrps      else None
    avg_discount = round(sum(discounts)/len(discounts),1) if discounts else None
    avg_rating   = round(sum(ratings)/len(ratings),  2) if ratings   else None

    # VADER scoring (fast, per-review)
    vader_scores = [vader_score(r.get("body","")) for r in reviews if r.get("body")]
    brand_sentiment = round(sum(vader_scores)/len(vader_scores), 3) if vader_scores else 0.0

    # Aspect sentiment via keyword matching
    asp_sentiment = aspect_sentiment(reviews)

    # Rating distribution
    rating_dist = Counter(str(int(r["stars"])) for r in reviews if r.get("stars"))

    # Monthly sentiment trend
    monthly = defaultdict(list)
    for rev in reviews:
        m = re.search(r"(\w+ \d{4})", rev.get("date",""))
        if m:
            monthly[m.group(1)].append(vader_score(rev.get("body","")))
    sentiment_trend = [
        {"month": k, "score": round(sum(v)/len(v), 3)}
        for k, v in sorted(monthly.items())
    ][-12:]

    # Price tier
    if avg_price:
        tier = "Budget" if avg_price < 2500 else "Mid-range" if avg_price < 5000 else "Premium" if avg_price < 10000 else "Luxury"
    else:
        tier = "Unknown"

    # Products list (clean)
    product_list = [{
        "asin":         p.get("asin"),
        "title":        p.get("title",""),
        "url":          p.get("url",""),
        "image_url":    p.get("image_url",""),
        "selling_price":p.get("selling_price"),
        "mrp":          p.get("mrp"),
        "discount_pct": p.get("discount_pct"),
        "rating":       p.get("rating"),
        "review_count": p.get("review_count",0),
        "bullets":      p.get("bullets",[]),
    } for p in products]

    return {
        "brand":                brand,
        "total_products":       len(products),
        "total_reviews_scraped":len(reviews),
        "avg_price":            avg_price,
        "avg_mrp":              avg_mrp,
        "avg_discount_pct":     avg_discount,
        "avg_rating":           avg_rating,
        "total_review_count":   sum(rev_counts),
        "sentiment_score":      brand_sentiment,
        "sentiment_label":      classify(brand_sentiment),
        "aspect_sentiment":     asp_sentiment,
        "rating_distribution":  dict(rating_dist),
        "sentiment_trend":      sentiment_trend,
        "price_tier":           tier,
        "price_tier_order":     {"Budget":1,"Mid-range":2,"Premium":3,"Luxury":4}.get(tier,5),
        "products":             product_list,
        # AI fields filled in next step
        "positive_themes":      [],
        "negative_themes":      [],
        "ai_summary":           "",
        "ai_aspect_notes":      {},
    }


# ─── Main ───────────────────────────────────────────────────────────────────────

def main():
    products_path = os.path.join(DATA_DIR, "raw_products.json")
    reviews_path  = os.path.join(DATA_DIR, "raw_reviews.json")

    if not os.path.exists(products_path):
        print("ERROR: raw_products.json not found. Run scrape.py first.")
        return

    with open(products_path) as f: all_products = json.load(f)
    with open(reviews_path)  as f: all_reviews  = json.load(f)

    print("Phase 1: Computing VADER scores + aspect sentiment...")
    brand_analyses = []
    for brand in all_products:
        products = all_products.get(brand, [])
        reviews  = all_reviews.get(brand, [])
        print(f"  {brand}: {len(products)} products, {len(reviews)} reviews")
        result = analyze_brand(brand, products, reviews)
        if result:
            brand_analyses.append(result)

    print(f"\nPhase 2: Claude review synthesis ({len(brand_analyses)} brands)...")
    for b in brand_analyses:
        brand = b["brand"]
        reviews = all_reviews.get(brand, [])
        print(f"  Calling Claude for {brand} ({len(reviews)} reviews)...")
        ai = claude_synthesize_brand(brand, reviews)
        b["positive_themes"]  = ai.get("positive_themes", [])
        b["negative_themes"]  = ai.get("negative_themes", [])
        b["ai_summary"]       = ai.get("summary", "")
        b["ai_aspect_notes"]  = ai.get("aspect_notes", {})
        print(f"  ✓ {brand}: {len(b['positive_themes'])} pos themes, {len(b['negative_themes'])} neg themes")
        time.sleep(1)   # rate limit courtesy

    print(f"\nPhase 3: Claude Agent Insights...")
    insights = claude_agent_insights(brand_analyses)
    print(f"  ✓ {len(insights)} insights generated")

    # Summary
    total_products = sum(b["total_products"]       for b in brand_analyses)
    total_reviews  = sum(b["total_reviews_scraped"] for b in brand_analyses)
    all_sentiments = [b["sentiment_score"]          for b in brand_analyses]
    avg_sentiment  = round(sum(all_sentiments)/len(all_sentiments), 3) if all_sentiments else 0

    output = {
        "generated_at": __import__("datetime").datetime.now().isoformat(),
        "summary": {
            "total_brands":   len(brand_analyses),
            "total_products": total_products,
            "total_reviews":  total_reviews,
            "avg_sentiment":  avg_sentiment,
        },
        "brands":          brand_analyses,
        "agent_insights":  insights,
    }

    out_path = os.path.join(DATA_DIR, "analysis.json")
    with open(out_path, "w") as f:
        json.dump(output, f, indent=2, ensure_ascii=False)

    print(f"\n=== ANALYSIS COMPLETE ===")
    print(f"Brands   : {len(brand_analyses)}")
    print(f"Products : {total_products}")
    print(f"Reviews  : {total_reviews}")
    print(f"Output   : {out_path}")
    print(f"\nAgent Insights:")
    for ins in insights:
        print(f"  {ins.get('icon','')} {ins.get('title','')}")

if __name__ == "__main__":
    main()
