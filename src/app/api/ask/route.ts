import { NextRequest, NextResponse } from "next/server";
import path from "path";
import fs from "fs";
import Anthropic from "@anthropic-ai/sdk";

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

export async function POST(req: NextRequest) {
  try {
    const { question, history } = await req.json();

    // Load latest analysis data as context
    const dataPath = path.join(process.cwd(), "scraper", "data", "analysis.json");
    if (!fs.existsSync(dataPath)) {
      return NextResponse.json({ error: "No data found. Run the scraper first." }, { status: 404 });
    }
    const data = JSON.parse(fs.readFileSync(dataPath, "utf-8"));

    // Compact brand summary for the system prompt
    const brandContext = data.brands.map((b: any) => ({
      brand: b.brand,
      avg_price: b.avg_price,
      avg_discount_pct: b.avg_discount_pct,
      avg_rating: b.avg_rating,
      sentiment_score: b.sentiment_score,
      price_tier: b.price_tier,
      total_review_count: b.total_review_count,
      total_reviews_scraped: b.total_reviews_scraped,
      ai_summary: b.ai_summary,
      positive_themes: b.positive_themes?.slice(0, 5).map((t: any) => t.theme),
      negative_themes: b.negative_themes?.slice(0, 5).map((t: any) => t.theme),
      aspect_sentiment: b.aspect_sentiment,
    }));

    const systemPrompt = `You are an expert competitive intelligence analyst for luggage brands on Amazon India.

You have access to real scraped data from Amazon India — product listings, customer reviews, pricing, discounts, and sentiment analysis.

DATA (as of ${data.generated_at?.slice(0, 10)}):
${JSON.stringify(brandContext, null, 2)}

SUMMARY:
- Brands tracked: ${data.summary.total_brands}
- Products analyzed: ${data.summary.total_products}
- Reviews processed: ${data.summary.total_reviews}
- Average sentiment: ${data.summary.avg_sentiment}

Answer the user's questions concisely and confidently based on this data.
Use specific numbers (prices in ₹, ratings, percentages) to support your answers.
If the user asks for a recommendation, give a clear opinion backed by the data.
Keep answers to 2-4 sentences unless a detailed breakdown is explicitly requested.
If the question can't be answered from this data, say so clearly.`;

    // Build message history
    const messages = [
      ...(history || []),
      { role: "user" as const, content: question },
    ];

    const response = await client.messages.create({
      model: "claude-sonnet-4-20250514",
      max_tokens: 600,
      system: systemPrompt,
      messages,
    });

    const answer = response.content[0].type === "text" ? response.content[0].text : "";

    return NextResponse.json({ answer });
  } catch (err: any) {
    console.error("AI ask error:", err);
    return NextResponse.json({ error: err.message || "AI request failed" }, { status: 500 });
  }
}
