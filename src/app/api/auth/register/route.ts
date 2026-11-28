import { NextRequest } from "next/server";
import { createSessionForUser, setSessionCookie } from "@/lib/auth";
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
      },
      { requireConfirmPassword: true }
    );

    if (created.error) {
      return Response.json({ error: created.error.message }, { status: created.error.status });
    }

    const userAgent = request.headers.get("user-agent") || "";
    const { token, expiresAt } = await createSessionForUser(created.student.id, false, userAgent);
    await setSessionCookie(token, expiresAt, false);

    return Response.json(
      {
        user: created.student,
        redirectTo: "/student",
      },
      { status: 201 }
    );
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : "Hindi magawa ang account." },
      { status: 500 }
    );
  }
}
