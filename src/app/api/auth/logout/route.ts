import { clearSessionCookie } from "@/lib/auth";

export async function POST() {
  await clearSessionCookie();
  return Response.json(
    { ok: true },
    { headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
  );
}
