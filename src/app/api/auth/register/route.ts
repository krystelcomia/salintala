import { NextRequest } from "next/server";
import { dbGet, dbRun, hashPassword, utcNow } from "@/lib/db";
import { createSessionForUser, setSessionCookie } from "@/lib/auth";
import { notifyAllAdmins, notifyUser } from "@/lib/notifications";
import {
  isValidEmail,
  isValidStudentId,
  isValidUsername,
  sanitizeSingleLine,
} from "@/lib/sanitize";

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const fullName = sanitizeSingleLine(body.fullName, 120);
    const studentId = sanitizeSingleLine(body.studentId, 30).toUpperCase();
    const email = sanitizeSingleLine(body.email, 160).toLowerCase();
    const username = sanitizeSingleLine(body.username, 30).toLowerCase();
    const password = typeof body.password === "string" ? body.password : "";
    const confirmPassword = typeof body.confirmPassword === "string" ? body.confirmPassword : "";
    const termsAccepted = Boolean(body.termsAccepted);

    if (!fullName || fullName.length < 2) {
      return Response.json({ error: "Pakilagay ang iyong buong pangalan (hindi bababa sa 2 karakter)." }, { status: 400 });
    }
    if (!isValidStudentId(studentId)) {
      return Response.json(
        { error: "Ang ID ng Mag-aaral ay dapat may 4–30 letra, numero, o gitling (hal., 2026-00123)." },
        { status: 400 }
      );
    }
    if (!isValidEmail(email)) {
      return Response.json({ error: "Pakilagay ang wastong email address." }, { status: 400 });
    }
    if (!isValidUsername(username)) {
      return Response.json(
        { error: "Ang username ay dapat may 3–30 karakter gamit ang mga letra, numero, underscore, tuldok, o gitling." },
        { status: 400 }
      );
    }
    if (password.length < 8) {
      return Response.json({ error: "Ang password ay dapat may hindi bababa sa 8 karakter." }, { status: 400 });
    }
    if (password !== confirmPassword) {
      return Response.json({ error: "Hindi magkatugma ang mga password." }, { status: 400 });
    }
    if (!termsAccepted) {
      return Response.json({ error: "Kailangang sumang-ayon sa Mga Tuntunin at Kundisyon." }, { status: 400 });
    }

    const dupEmail = await dbGet("SELECT id FROM users WHERE LOWER(email) = ?", [email]);
    if (dupEmail) {
      return Response.json({ error: "Nakarehistro na ang email address na ito." }, { status: 409 });
    }
    const dupUsername = await dbGet("SELECT id FROM users WHERE LOWER(username) = ?", [username]);
    if (dupUsername) {
      return Response.json({ error: "Ginagamit na ang username na ito." }, { status: 409 });
    }
    const dupStudentId = await dbGet("SELECT id FROM users WHERE UPPER(student_id) = ?", [studentId]);
    if (dupStudentId) {
      return Response.json({ error: "Nakarehistro na ang ID ng Mag-aaral na ito." }, { status: 409 });
    }

    const passwordHash = hashPassword(password);
    const result = await dbRun(
      `INSERT INTO users (full_name, student_id, email, username, password_hash, role, status, terms_accepted_at)
       VALUES (?, ?, ?, ?, ?, 'student', 'active', ?)`,
      [fullName, studentId, email, username, passwordHash, utcNow()],
      { returningId: true }
    );

    const newUserId = result.lastInsertRowid;

    await notifyUser({
      userId: newUserId,
      type: "welcome",
      title: "Maligayang Pagdating sa SalinTala!",
      message:
        "Simulan ang iyong paglalakbay sa panitikang Pilipino. Galugarin ang aming koleksiyon ng mga klasikong akda.",
      linkUrl: "/student/explore",
    });

    await notifyAllAdmins({
      type: "student_registered",
      title: "Bagong Pagpaparehistro ng Mag-aaral",
      message: `Si ${fullName} (@${username}, ID: ${studentId}) ay nagparehistro ng account ng mag-aaral.`,
      linkUrl: `/admin/students/${newUserId}`,
    });

    const userAgent = request.headers.get("user-agent") || "";
    const { token, expiresAt } = await createSessionForUser(newUserId, false, userAgent);
    await setSessionCookie(token, expiresAt, false);

    return Response.json(
      {
        user: {
          id: newUserId,
          full_name: fullName,
          student_id: studentId,
          email,
          username,
          role: "student",
          status: "active",
        },
        redirectTo: "/student",
      },
      { status: 201 }
    );
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : "Unable to create account." },
      { status: 500 }
    );
  }
}
