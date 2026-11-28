export function sanitizeText(value: unknown, maxLength = 5000): string {
  if (typeof value !== "string") return "";
  return value
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .trim()
    .slice(0, maxLength);
}

export function sanitizeSingleLine(value: unknown, maxLength = 250): string {
  return sanitizeText(value, maxLength).replace(/\s+/g, " ");
}

export function isValidHttpUrl(value: string): boolean {
  if (!value) return false;
  try {
    const parsed = new URL(value);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

export function isValidCoverUrl(value: string): boolean {
  if (!value) return false;
  if (value.startsWith("/uploads/")) return true;
  return isValidHttpUrl(value);
}

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")
    .slice(0, 80) || "aklat";
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export function isValidUsername(username: string): boolean {
  return /^[a-zA-Z0-9_.-]{3,30}$/.test(username);
}

export function isValidStudentId(studentId: string): boolean {
  return /^[a-zA-Z0-9-]{4,30}$/.test(studentId);
}

export function isValidRecoveryCode(code: string): boolean {
  return /^\d{6}$/.test(code);
}

export function formatReadingDuration(totalSeconds: number): string {
  if (!totalSeconds || totalSeconds <= 0) return "0 min";
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  if (hours > 0 && minutes > 0) return `${hours} oras ${minutes} min`;
  if (hours > 0) return `${hours} oras`;
  return `${Math.max(1, minutes)} min`;
}
