import { NextRequest } from "next/server";
import { getDb, hashPassword } from "@/lib/db";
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
      return Response.json({ error: "Please enter your full name (at least 2 characters)." }, { status: 400 });
    }
    if (!isValidStudentId(studentId)) {
      return Response.json(
        { error: "Student ID must be 4–30 alphanumeric characters or hyphens (e.g., 2026-00123)." },
        { status: 400 }
      );
    }
    if (!isValidEmail(email)) {
      return Response.json({ error: "Please enter a valid email address." }, { status: 400 });
    }
    if (!isValidUsername(username)) {
      return Response.json(
        { error: "Username must be 3–30 characters using letters, numbers, underscores, dots, or hyphens." },
        { status: 400 }
      );
    }
    if (password.length < 8) {
      return Response.json({ error: "Password must be at least 8 characters long." }, { status: 400 });
    }
    if (password !== confirmPassword) {
      return Response.json({ error: "Passwords do not match." }, { status: 400 });
    }
    if (!termsAccepted) {
      return Response.json({ error: "You must agree to the Terms and Conditions." }, { status: 400 });
    }

    const db = getDb();

    // Explicit uniqueness checks for clear field-level errors
    const dupEmail = db.prepare("SELECT id FROM users WHERE LOWER(email) = ?").get(email);
    if (dupEmail) {
      return Response.json({ error: "This email address is already registered." }, { status: 409 });
    }
    const dupUsername = db.prepare("SELECT id FROM users WHERE LOWER(username) = ?").get(username);
    if (dupUsername) {
      return Response.json({ error: "This username is already taken." }, { status: 409 });
    }
    const dupStudentId = db.prepare("SELECT id FROM users WHERE UPPER(student_id) = ?").get(studentId);
    if (dupStudentId) {
      return Response.json({ error: "This Student ID is already registered." }, { status: 409 });
    }

    // Security rule: public sign-up ALWAYS creates a student account, ignoring any role parameter
    const passwordHash = hashPassword(password);
    const result = db
      .prepare(`
        INSERT INTO users (full_name, student_id, email, username, password_hash, role, status, terms_accepted_at)
        VALUES (?, ?, ?, ?, ?, 'student', 'active', datetime('now'))
      `)
      .run(fullName, studentId, email, username, passwordHash);

    const newUserId = Number(result.lastInsertRowid);

    notifyUser({
      userId: newUserId,
      type: "welcome",
      title: "Maligayang Pagdating sa SalinTala!",
      message:
        "Simulan ang iyong paglalakbay sa panitikang Pilipino. Galugarin ang aming koleksiyon ng mga klasikong akda.",
      linkUrl: "/student/explore",
    });

    notifyAllAdmins({
      type: "student_registered",
      title: "New Student Registration",
      message: `${fullName} (@${username}, ID: ${studentId}) registered for a student account.`,
      linkUrl: `/admin/students/${newUserId}`,
    });

    const userAgent = request.headers.get("user-agent") || "";
    const { token, expiresAt } = createSessionForUser(newUserId, false, userAgent);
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
