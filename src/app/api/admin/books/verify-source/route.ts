import { NextRequest } from "next/server";
import { requireApiAdmin } from "@/lib/auth";
import { verifySourceUrls } from "@/lib/discovery";
import { sanitizeSingleLine } from "@/lib/sanitize";

export async function POST(request: NextRequest) {
  const auth = await requireApiAdmin();
  if (auth.error) return auth.error;

  try {
    const body = (await request.json()) as Record<string, unknown>;
    const sourceUrl = sanitizeSingleLine(body.sourceUrl || "", 500);
    const readingUrl = sanitizeSingleLine(body.readingUrl || sourceUrl, 500);
    const coverUrl = sanitizeSingleLine(body.coverUrl || "", 500);

    const verification = await verifySourceUrls({ sourceUrl, readingUrl, coverUrl });
    return Response.json(verification);
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : "Failed to verify source URLs." },
      { status: 500 }
    );
  }
}
