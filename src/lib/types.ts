export interface Theme {
  theme: string;
  count: number;
}

export interface AspectSentiment {
  [aspect: string]: number;
}

export interface RatingDistribution {
  [star: string]: number;
}

export interface SentimentTrend {
  month: string;
  score: number;
}

export interface Product {
  asin: string;
  title: string;
  url: string;
  image_url: string;
  selling_price: number | null;
  mrp: number | null;
  discount_pct: number | null;
  rating: number | null;
  review_count: number;
  bullets: string[];
}

export interface BrandData {
  brand: string;
  total_products: number;
  total_reviews_scraped: number;
  avg_price: number | null;
  avg_mrp: number | null;
  avg_discount_pct: number | null;
  avg_rating: number | null;
  total_review_count: number;
  sentiment_score: number;
  sentiment_label: "positive" | "negative" | "neutral";
  aspect_sentiment: AspectSentiment;
  rating_distribution: RatingDistribution;
  positive_themes: Theme[];
  negative_themes: Theme[];
  sentiment_trend: SentimentTrend[];
  price_tier: string;
  price_tier_order: number;
  products: Product[];
}

export interface AgentInsight {
  type: "winner" | "anomaly" | "warning" | "risk" | "strategy";
  icon: string;
  title: string;
  detail: string;
}

export interface Summary {
  total_brands: number;
  total_products: number;
  total_reviews: number;
  avg_sentiment: number;
}

export interface DashboardData {
  generated_at: string;
  summary: Summary;
  brands: BrandData[];
  agent_insights: AgentInsight[];
}
