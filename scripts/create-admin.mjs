#!/usr/bin/env node
// Secure CLI script to create an administrator account (no public admin self-registration)
import path from "node:path";
import crypto from "node:crypto";
import { DatabaseSync } from "node:sqlite";

const [, , fullName, email, username, password] = process.argv;

if (!fullName || !email || !username || !password || password.length < 10) {
  console.error("Usage: node scripts/create-admin.mjs \"Full Name\" admin@domain.ph username \"StrongPassword10+\"");
  process.exit(1);
}

const dbPath = process.env.SALINTALA_DB_PATH || path.join(process.cwd(), "data", "salintala.db");
const db = new DatabaseSync(dbPath);
const salt = crypto.randomBytes(16).toString("hex");
const hash = `${salt}:${crypto.scryptSync(password, salt, 64).toString("hex")}`;

db.prepare(`
  INSERT INTO users (full_name, student_id, email, username, password_hash, role, status, terms_accepted_at)
  VALUES (?, NULL, ?, ?, ?, 'admin', 'active', datetime('now'))
`).run(fullName, email.toLowerCase(), username.toLowerCase(), hash);

console.log(`Administrator account created for ${fullName} (${email})`);
