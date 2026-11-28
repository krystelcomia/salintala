import { dbGet, dbRun, hashPassword, utcNow } from "@/lib/db";
import { notifyAllAdmins, notifyUser } from "@/lib/notifications";
import {
  isValidEmail,
  isValidRecoveryCode,
  isValidStudentId,
  isValidUsername,
  sanitizeSingleLine,
} from "@/lib/sanitize";

export interface StudentRegistrationInput {
  fullName: unknown;
  studentId: unknown;
  email: unknown;
  username: unknown;
  password: unknown;
  confirmPassword?: unknown;
  recoveryCode?: unknown;
}

export interface CreatedStudentAccount {
  id: number;
  full_name: string;
  student_id: string;
  email: string;
  username: string;
  role: "student";
  status: "active";
}

type StudentCreationResult =
  | { student: CreatedStudentAccount; error?: never }
  | { student?: never; error: { message: string; status: number } };

/** Validates, creates, and announces a new active student account visible to admins. */
export async function createStudentAccount(
  input: StudentRegistrationInput,
  options: {
    requireConfirmPassword?: boolean;
    requireRecoveryCode?: boolean;
    createdByAdmin?: boolean;
  } = {}
): Promise<StudentCreationResult> {
  const fullName = sanitizeSingleLine(input.fullName, 120);
  const studentId = sanitizeSingleLine(input.studentId, 30).toUpperCase();
  const email = sanitizeSingleLine(input.email, 160).toLowerCase();
  const username = sanitizeSingleLine(input.username, 30).toLowerCase();
  const password = typeof input.password === "string" ? input.password : "";
  const confirmPassword = typeof input.confirmPassword === "string" ? input.confirmPassword : "";
  const recoveryCode = sanitizeSingleLine(input.recoveryCode, 12);

  if (!fullName || fullName.length < 2) {
    return {
      error: {
        message: "Pakilagay ang buong pangalan (hindi bababa sa 2 karakter).",
        status: 400,
      },
    };
  }
  if (!isValidStudentId(studentId)) {
    return {
      error: {
        message: "Ang ID ng Mag-aaral ay dapat may 4–30 letra, numero, o gitling (hal., 2026-00123).",
        status: 400,
      },
    };
  }
  if (!isValidEmail(email)) {
    return { error: { message: "Pakilagay ang wastong email address.", status: 400 } };
  }
  if (!isValidUsername(username)) {
    return {
      error: {
        message:
          "Ang username ay dapat may 3–30 karakter gamit ang mga letra, numero, underscore, tuldok, o gitling.",
        status: 400,
      },
    };
  }
  if (password.length < 8) {
    return {
      error: {
        message: "Ang password ay dapat may hindi bababa sa 8 karakter.",
        status: 400,
      },
    };
  }
  if (options.requireConfirmPassword && password !== confirmPassword) {
    return { error: { message: "Hindi magkatugma ang mga password.", status: 400 } };
  }
  if ((options.requireRecoveryCode || recoveryCode.length > 0) && !isValidRecoveryCode(recoveryCode)) {
    return {
      error: {
        message: "Ang 6-digit na code sa pagbawi ay dapat binubuo ng eksaktong 6 na numero (hal., 123456).",
        status: 400,
      },
    };
  }

  const dupEmail = await dbGet("SELECT id FROM users WHERE LOWER(email) = ?", [email]);
  if (dupEmail) {
    return { error: { message: "Nakarehistro na ang email address na ito.", status: 409 } };
  }
  const dupUsername = await dbGet("SELECT id FROM users WHERE LOWER(username) = ?", [username]);
  if (dupUsername) {
    return { error: { message: "Ginagamit na ang username na ito.", status: 409 } };
  }
  const dupStudentId = await dbGet("SELECT id FROM users WHERE UPPER(student_id) = ?", [studentId]);
  if (dupStudentId) {
    return { error: { message: "Nakarehistro na ang ID ng Mag-aaral na ito.", status: 409 } };
  }

  const passwordHash = hashPassword(password);
  const recoveryCodeHash = recoveryCode ? hashPassword(recoveryCode) : "";
  const result = await dbRun(
    `INSERT INTO users (full_name, student_id, email, username, password_hash, recovery_code_hash, role, status, terms_accepted_at)
     VALUES (?, ?, ?, ?, ?, ?, 'student', 'active', ?)`,
    [fullName, studentId, email, username, passwordHash, recoveryCodeHash, utcNow()],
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

  if (!options.createdByAdmin) {
    await notifyAllAdmins({
      type: "student_registered",
      title: "Bagong Pagpaparehistro ng Mag-aaral",
      message: `Si ${fullName} (@${username}, ID: ${studentId}) ay nagparehistro ng account ng mag-aaral.`,
      linkUrl: `/admin/students/${newUserId}`,
    });
  }

  return {
    student: {
      id: newUserId,
      full_name: fullName,
      student_id: studentId,
      email,
      username,
      role: "student",
      status: "active",
    },
  };
}
