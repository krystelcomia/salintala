import { dbRun } from "./db";

export async function logAdminAction(params: {
  adminId: number;
  action: string;
  targetType: string;
  targetId?: string | number;
  details?: string;
}): Promise<void> {
  await dbRun(
    `INSERT INTO admin_activity_logs (admin_id, action, target_type, target_id, details)
     VALUES (?, ?, ?, ?, ?)`,
    [
      params.adminId,
      params.action,
      params.targetType,
      params.targetId !== undefined ? String(params.targetId) : "",
      params.details || "",
    ]
  );
}
