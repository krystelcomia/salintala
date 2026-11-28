import { getDb } from "./db";

export function notifyUser(params: {
  userId: number;
  type: string;
  title: string;
  message: string;
  linkUrl?: string;
}): void {
  const db = getDb();
  db.prepare(`
    INSERT INTO notifications (user_id, type, title, message, link_url)
    VALUES (?, ?, ?, ?, ?)
  `).run(params.userId, params.type, params.title, params.message, params.linkUrl || "");
}

export function notifyAllAdmins(params: {
  type: string;
  title: string;
  message: string;
  linkUrl?: string;
}): void {
  const db = getDb();
  const admins = db.prepare("SELECT id FROM users WHERE role = 'admin' AND status = 'active'").all() as {
    id: number;
  }[];
  const stmt = db.prepare(`
    INSERT INTO notifications (user_id, type, title, message, link_url)
    VALUES (?, ?, ?, ?, ?)
  `);
  for (const admin of admins) {
    stmt.run(admin.id, params.type, params.title, params.message, params.linkUrl || "");
  }
}

export function notifyAllActiveStudents(params: {
  type: string;
  title: string;
  message: string;
  linkUrl?: string;
}): void {
  const db = getDb();
  const students = db
    .prepare("SELECT id FROM users WHERE role = 'student' AND status != 'deactivated'")
    .all() as { id: number }[];
  const stmt = db.prepare(`
    INSERT INTO notifications (user_id, type, title, message, link_url)
    VALUES (?, ?, ?, ?, ?)
  `);
  for (const s of students) {
    stmt.run(s.id, params.type, params.title, params.message, params.linkUrl || "");
  }
}
