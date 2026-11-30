import { getCurrentUser } from "@/lib/auth";

const NO_STORE_HEADERS = { "Cache-Control": "no-store, no-cache, must-revalidate" };

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return Response.json({ user: null }, { status: 401, headers: NO_STORE_HEADERS });
  }
  return Response.json({ user }, { headers: NO_STORE_HEADERS });
}
