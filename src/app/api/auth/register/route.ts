import { NextRequest } from "next/server";
import { clearSessionCookie } from "@/lib/auth";
import { createStudentAccount } from "@/lib/students";

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const termsAccepted = Boolean(body.termsAccepted);

    if (!termsAccepted) {
      return Response.json(
        { error: "Kailangang sumang-ayon sa Mga Tuntunin at Kundisyon." },
        { status: 400 }
      );
    }

    const created = await createStudentAccount(
      {
        fullName: body.fullName,
        studentId: body.studentId,
        email: body.email,
        username: body.username,
        password: body.password,
        confirmPassword: body.confirmPassword,
        recoveryCode: body.recoveryCode,
      },
      { requireConfirmPassword: true, requireRecoveryCode: true }
    );

    if (created.error) {
      return Response.json({ error: created.error.message }, { status: created.error.status });
    }

    // Do not grant a session upon registration; require explicit login via /login.
    await clearSessionCookie();

    return Response.json(
      {
        user: created.student,
        requiresLogin: true,
        message:
          "Matagumpay na nagawa ang iyong account at handa na itong gamitin. Mangyaring mag-sign in sa pormularyo ng pag-login upang mabuksan ang iyong dashboard.",
      },
      { status: 201, headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
    );
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : "Hindi magawa ang account." },
      { status: 500 }
    );
  }
}
