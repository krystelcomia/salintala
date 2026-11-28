import { getDb } from "./db";

export function logAdminAction(params: {
  adminId: number;
  action: string;
  targetType: string;
  targetId?: string | number;
  details?: string;
}): void {
  const db = getDb();
  db.prepare(`
    INSERT INTO admin_activity_logs (admin_id, action, target_type, target_id, details)
    VALUES (?, ?, ?, ?, ?)
  `).run(
    params.adminId,
    params.action,
    params.targetType,
    params.targetId !== undefined ? String(params.targetId) : "",
    params.details || ""
  );
}
