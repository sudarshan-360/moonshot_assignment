import { NextResponse } from "next/server";
import path from "path";
import fs from "fs";

export async function GET() {
  const dataPath = path.join(process.cwd(), "scraper", "data", "analysis.json");

  if (!fs.existsSync(dataPath)) {
    return NextResponse.json(
      {
        error:
          "Data not found. Please run the scraper first:\n  cd scraper && pip install -r requirements.txt\n  python scrape.py\n  python analyze.py",
      },
      { status: 404 }
    );
  }

  const raw = fs.readFileSync(dataPath, "utf-8");
  const data = JSON.parse(raw);
  return NextResponse.json(data);
}
