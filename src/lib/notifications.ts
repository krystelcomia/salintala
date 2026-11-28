import { dbAll, dbRun } from "./db";

export async function notifyUser(params: {
  userId: number;
  type: string;
  title: string;
  message: string;
  linkUrl?: string;
}): Promise<void> {
  await dbRun(
    `INSERT INTO notifications (user_id, type, title, message, link_url)
     VALUES (?, ?, ?, ?, ?)`,
    [params.userId, params.type, params.title, params.message, params.linkUrl || ""]
  );
}

export async function notifyAllAdmins(params: {
  type: string;
  title: string;
  message: string;
  linkUrl?: string;
}): Promise<void> {
  const admins = await dbAll<{ id: number }>(
    "SELECT id FROM users WHERE role = 'admin' AND status = 'active'"
  );
  for (const admin of admins) {
    await dbRun(
      `INSERT INTO notifications (user_id, type, title, message, link_url)
       VALUES (?, ?, ?, ?, ?)`,
      [admin.id, params.type, params.title, params.message, params.linkUrl || ""]
    );
  }
}

export async function notifyAllActiveStudents(params: {
  type: string;
  title: string;
  message: string;
  linkUrl?: string;
}): Promise<void> {
  const students = await dbAll<{ id: number }>(
    "SELECT id FROM users WHERE role = 'student' AND status != 'deactivated'"
  );
  for (const s of students) {
    await dbRun(
      `INSERT INTO notifications (user_id, type, title, message, link_url)
       VALUES (?, ?, ?, ?, ?)`,
      [s.id, params.type, params.title, params.message, params.linkUrl || ""]
    );
  }
}
