"""
Amazon India Luggage Scraper — Playwright Edition
Uses a real browser so Amazon cannot detect bot traffic.
"""

import asyncio
import json
import re
import os
import random
from datetime import datetime
from playwright.async_api import async_playwright, Page, Browser

# ─── Config ────────────────────────────────────────────────────────────────────

BRANDS = [
    "Safari",
    "Skybags",
    "American Tourister",
    "VIP",
    "Aristocrat",
    "Nasher Miles",
]

BASE_URL = "https://www.amazon.in"
DATA_DIR = os.path.join(os.path.dirname(__file__), "data")
os.makedirs(DATA_DIR, exist_ok=True)

PRODUCTS_PER_BRAND = 10
REVIEWS_PER_PRODUCT = 50


# ─── Helpers ───────────────────────────────────────────────────────────────────

def parse_price(text):
    if not text:
        return None
    cleaned = re.sub(r"[^\d.]", "", text.replace(",", ""))
    try:
        return float(cleaned) if cleaned else None
    except ValueError:
        return None


def parse_rating(text):
    if not text:
        return None
    m = re.search(r"(\d+\.?\d*)", text)
    return float(m.group(1)) if m else None


def parse_int(text):
    if not text:
        return 0
    cleaned = re.sub(r"[^\d]", "", text)
    return int(cleaned) if cleaned else 0


async def human_delay(min_s=1.5, max_s=3.5):
    await asyncio.sleep(random.uniform(min_s, max_s))


async def scroll_page(page):
    await page.evaluate("""
        () => new Promise(resolve => {
            let steps = 0;
            const tick = () => {
                window.scrollBy(0, Math.floor(Math.random() * 300 + 150));
                steps++;
                if (steps < 6) setTimeout(tick, Math.floor(Math.random() * 400 + 200));
                else resolve();
            };
            tick();
        })
    """)
    await asyncio.sleep(0.4)


async def safe_text(page, selector):
    try:
        el = await page.query_selector(selector)
        return (await el.inner_text()).strip() if el else ""
    except Exception:
        return ""


async def safe_attr(page, selector, attr):
    try:
        el = await page.query_selector(selector)
        return (await el.get_attribute(attr) or "").strip() if el else ""
    except Exception:
        return ""


async def check_blocked(page):
    try:
        body = await page.content()
        url = page.url
        title = await page.title()
        signals = [
            "captcha" in body.lower(),
            "robot" in body.lower(),
            "automated access" in body.lower(),
            "/errors/validateCaptcha" in url,
        ]
        if any(signals):
            print("  [!] CAPTCHA detected — sleeping 35s")
            await asyncio.sleep(35)
            return True
    except Exception:
        pass
    return False


# ─── Browser Setup ──────────────────────────────────────────────────────────────

async def make_browser_context(playwright):
    browser = await playwright.chromium.launch(
        headless=True,
        args=[
            "--no-sandbox",
            "--disable-blink-features=AutomationControlled",
            "--disable-dev-shm-usage",
            "--window-size=1366,768",
        ],
    )
    ctx = await browser.new_context(
        viewport={"width": 1366, "height": 768},
        locale="en-IN",
        timezone_id="Asia/Kolkata",
        user_agent=(
            "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) "
            "AppleWebKit/537.36 (KHTML, like Gecko) "
            "Chrome/124.0.0.0 Safari/537.36"
        ),
        extra_http_headers={
            "Accept-Language": "en-IN,en-GB;q=0.9,en-US;q=0.8,en;q=0.7",
            "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
            "Accept-Encoding": "gzip, deflate, br",
            "DNT": "1",
        },
    )
    await ctx.add_init_script("""
        Object.defineProperty(navigator, 'webdriver', { get: () => undefined });
        Object.defineProperty(navigator, 'plugins', { get: () => [1, 2, 3, 4] });
        Object.defineProperty(navigator, 'languages', { get: () => ['en-IN', 'en-GB', 'en'] });
        window.chrome = { runtime: {}, loadTimes: function(){}, csi: function(){} };
        Object.defineProperty(navigator, 'platform', { get: () => 'MacIntel' });
    """)
    return browser, ctx


# ─── Search ────────────────────────────────────────────────────────────────────

async def collect_asins(page, brand, target=PRODUCTS_PER_BRAND):
    from urllib.parse import quote_plus
    asins = []
    for pg in range(1, 5):
        if len(asins) >= target:
            break
        query = quote_plus(f"{brand} trolley luggage bag")
        url = f"{BASE_URL}/s?k={query}&page={pg}&i=luggage"
        print(f"  Search page {pg}: {url}")
        try:
            await page.goto(url, wait_until="domcontentloaded", timeout=35000)
        except Exception as e:
            print(f"  [!] Search nav error: {e}")
            break
        await human_delay(2.5, 5)
        await scroll_page(page)
        if await check_blocked(page):
            await page.goto(url, wait_until="domcontentloaded", timeout=35000)
            await human_delay(5, 8)
        results = await page.query_selector_all("[data-component-type='s-search-result']")
        found = []
        for r in results:
            asin = await r.get_attribute("data-asin")
            if asin and len(asin) == 10 and asin not in asins:
                found.append(asin)
                asins.append(asin)
        print(f"  Page {pg}: +{len(found)} ASINs (total {len(asins)})")
        if not found:
            break
        await human_delay(1.5, 3)
    return asins[:target]


# ─── Product ───────────────────────────────────────────────────────────────────

async def scrape_product(page, asin):
    url = f"{BASE_URL}/dp/{asin}"
    try:
        await page.goto(url, wait_until="domcontentloaded", timeout=35000)
    except Exception as e:
        print(f"    [!] Product nav error: {e}")
        return None
    await human_delay(2, 4)
    await scroll_page(page)
    if await check_blocked(page):
        return None

    title = await safe_text(page, "#productTitle")

    # Price
    selling_price = None
    for sel in [
        ".a-price .a-offscreen",
        "#corePriceDisplay_desktop_feature_div span.a-offscreen",
        "#priceblock_ourprice",
        "#priceblock_dealprice",
        "span.a-price-whole",
    ]:
        raw = await safe_text(page, sel)
        if raw:
            p = parse_price(raw)
            if p and p > 100:
                selling_price = p
                break

    # MRP
    mrp = None
    mrp_raw = await safe_text(page, "span.a-price.a-text-price span.a-offscreen")
    if not mrp_raw:
        mrp_raw = await safe_text(page, ".basisPrice span.a-offscreen")
    if mrp_raw:
        m = parse_price(mrp_raw)
        if m and m != selling_price:
            mrp = m

    discount_pct = None
    if mrp and selling_price and mrp > selling_price:
        discount_pct = round((mrp - selling_price) / mrp * 100, 1)

    # Rating
    rating = None
    for sel in [
        "span[data-hook='rating-out-of-text']",
        "i[data-hook='average-star-rating'] span.a-icon-alt",
        "#acrPopover span.a-icon-alt",
        "span.a-icon-alt",
    ]:
        raw = await safe_text(page, sel)
        if raw and "out of" in raw.lower():
            rating = parse_rating(raw)
            if rating:
                break

    # Review count
    review_count = 0
    for sel in ["#acrCustomerReviewText", "span[data-hook='total-review-count']"]:
        raw = await safe_text(page, sel)
        if raw:
            review_count = parse_int(raw)
            if review_count:
                break

    # Bullets
    bullet_els = await page.query_selector_all("#feature-bullets li span.a-list-item")
    bullets = []
    for el in bullet_els[:6]:
        t = (await el.inner_text()).strip()
        if t and len(t) > 3:
            bullets.append(t)

    # Image
    image_url = await safe_attr(page, "#landingImage", "src")
    if not image_url:
        image_url = await safe_attr(page, "#imgBlkFront", "src")

    if not title:
        print(f"    [!] No title for {asin}, skipping")
        return None

    print(f"    ✓ {title[:65]}...")
    print(f"      ₹{selling_price} | MRP ₹{mrp} | {discount_pct}% off | ★{rating} | {review_count} reviews")

    return {
        "asin": asin,
        "title": title,
        "url": url,
        "image_url": image_url,
        "selling_price": selling_price,
        "mrp": mrp,
        "discount_pct": discount_pct,
        "rating": rating,
        "review_count": review_count,
        "bullets": bullets,
        "scraped_at": datetime.now().isoformat(),
    }


# ─── Reviews ───────────────────────────────────────────────────────────────────

async def collect_reviews(page, asin, target=REVIEWS_PER_PRODUCT):
    reviews = []
    for pg in range(1, 7):
        if len(reviews) >= target:
            break
        url = (
            f"{BASE_URL}/product-reviews/{asin}"
            f"?ie=UTF8&reviewerType=all_reviews&pageNumber={pg}&sortBy=recent"
        )
        try:
            await page.goto(url, wait_until="domcontentloaded", timeout=30000)
        except Exception as e:
            print(f"      [!] Reviews nav error: {e}")
            break
        await human_delay(1.5, 3)
        if await check_blocked(page):
            break

        review_els = await page.query_selector_all("div[data-hook='review']")
        page_reviews = []
        for el in review_els:
            try:
                star_el = await el.query_selector("i[data-hook='review-star-rating'] span.a-icon-alt")
                if not star_el:
                    star_el = await el.query_selector("i[data-hook='cmps-review-star-rating'] span.a-icon-alt")
                stars = parse_rating(await star_el.inner_text() if star_el else "")

                title_el = await el.query_selector("a[data-hook='review-title'] span:not(.a-icon-alt)")
                if not title_el:
                    title_el = await el.query_selector("span[data-hook='review-title']")
                rev_title = (await title_el.inner_text()).strip() if title_el else ""

                body_el = await el.query_selector("span[data-hook='review-body'] span")
                body = (await body_el.inner_text()).strip() if body_el else ""

                date_el = await el.query_selector("span[data-hook='review-date']")
                date = (await date_el.inner_text()).strip() if date_el else ""

                verified_el = await el.query_selector("span[data-hook='avp-badge']")
                verified = verified_el is not None

                if body and stars:
                    page_reviews.append({
                        "asin": asin,
                        "stars": stars,
                        "title": rev_title,
                        "body": body,
                        "date": date,
                        "verified": verified,
                    })
            except Exception:
                continue

        reviews.extend(page_reviews)
        print(f"      Reviews pg {pg}: +{len(page_reviews)} (total {len(reviews)})")
        if len(page_reviews) < 3:
            break
        await human_delay(1.5, 2.5)

    return reviews[:target]


# ─── Save ──────────────────────────────────────────────────────────────────────

def save_data(products, reviews):
    with open(os.path.join(DATA_DIR, "raw_products.json"), "w") as f:
        json.dump(products, f, indent=2, ensure_ascii=False)
    with open(os.path.join(DATA_DIR, "raw_reviews.json"), "w") as f:
        json.dump(reviews, f, indent=2, ensure_ascii=False)
    total_p = sum(len(v) for v in products.values())
    total_r = sum(len(v) for v in reviews.values())
    print(f"  [saved] {total_p} products, {total_r} reviews")


# ─── Main ───────────────────────────────────────────────────────────────────────

async def main():
    all_products = {}
    all_reviews = {}

    async with async_playwright() as p:
        browser, ctx = await make_browser_context(p)
        page = await ctx.new_page()

        # Warm up with homepage visit
        print("Warming up browser session...")
        try:
            await page.goto(BASE_URL, wait_until="domcontentloaded", timeout=20000)
            await human_delay(3, 5)
            await scroll_page(page)
            print("Session ready.\n")
        except Exception as e:
            print(f"Warmup error (non-fatal): {e}")

        for brand in BRANDS:
            print(f"\n{'='*62}")
            print(f"  Brand: {brand}")
            print(f"{'='*62}")

            brand_products = []
            brand_reviews = []

            asins = await collect_asins(page, brand, target=PRODUCTS_PER_BRAND)
            print(f"  Total ASINs for {brand}: {len(asins)}")

            for i, asin in enumerate(asins):
                print(f"\n  [{i+1}/{len(asins)}] {asin}")
                product = await scrape_product(page, asin)
                if not product:
                    continue
                product["brand"] = brand
                brand_products.append(product)
                await human_delay(2, 4)

                reviews = await collect_reviews(page, asin, target=REVIEWS_PER_PRODUCT)
                for rev in reviews:
                    rev["brand"] = brand
                brand_reviews.extend(reviews)
                await human_delay(2, 4)

            all_products[brand] = brand_products
            all_reviews[brand] = brand_reviews
            save_data(all_products, all_reviews)

            print(f"\n  Done {brand}: {len(brand_products)} products, {len(brand_reviews)} reviews")

            if brand != BRANDS[-1]:
                pause = random.uniform(8, 15)
                print(f"  Pausing {pause:.0f}s...")
                await asyncio.sleep(pause)

        await ctx.close()
        await browser.close()

    print("\n\n=== SCRAPING COMPLETE ===")
    print(f"Products : {sum(len(v) for v in all_products.values())}")
    print(f"Reviews  : {sum(len(v) for v in all_reviews.values())}")
    print(f"Data dir : {DATA_DIR}")
    print("\nNext step: python analyze.py")


if __name__ == "__main__":
    asyncio.run(main())
