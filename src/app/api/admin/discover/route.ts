import { NextRequest } from "next/server";
import { requireApiAdmin } from "@/lib/auth";
import { discoverOnlineBooks } from "@/lib/discovery";
import { sanitizeSingleLine } from "@/lib/sanitize";

export async function GET(request: NextRequest) {
  const auth = await requireApiAdmin();
  if (auth.error) return auth.error;

  const { searchParams } = new URL(request.url);
  const query = sanitizeSingleLine(searchParams.get("q") || "Tagalog Philippine literature", 150);
  const source = sanitizeSingleLine(searchParams.get("source") || "all", 40);

  if (!query) {
    return Response.json({ error: "Please enter a search term." }, { status: 400 });
  }

  const data = await discoverOnlineBooks(query, source);
  return Response.json(data);
}
