import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { NextRequest } from "next/server";
import { put } from "@vercel/blob";
import { requireApiAdmin } from "@/lib/auth";

export async function POST(request: NextRequest) {
  const auth = await requireApiAdmin();
  if (auth.error) return auth.error;

  try {
    const formData = await request.formData();
    const file = formData.get("file");
    const kind = String(formData.get("kind") || "cover");

    if (!(file instanceof File)) {
      return Response.json({ error: "No file uploaded." }, { status: 400 });
    }

    if (file.size > 5 * 1024 * 1024) {
      return Response.json({ error: "File exceeds 5MB upload limit." }, { status: 400 });
    }

    const ext = path.extname(file.name).toLowerCase();
    const buffer = Buffer.from(await file.arrayBuffer());

    if (kind === "cover") {
      const allowedImageExts = [".jpg", ".jpeg", ".png", ".webp"];
      if (!allowedImageExts.includes(ext)) {
        return Response.json({ error: "Cover must be .jpg, .jpeg, .png, or .webp." }, { status: 400 });
      }
      const filename = `${Date.now()}-${crypto.randomBytes(6).toString("hex")}${ext}`;

      if (process.env.BLOB_READ_WRITE_TOKEN) {
        const blob = await put(`covers/${filename}`, buffer, {
          access: "public",
          contentType: file.type || "image/jpeg",
        });
        return Response.json({ url: blob.url, filename });
      }

      if (process.env.VERCEL === "1") {
        return Response.json(
          {
            error:
              "File upload on Vercel requires a Vercel Blob store (BLOB_READ_WRITE_TOKEN). You can paste a verified HTTPS cover URL instead.",
          },
          { status: 400 }
        );
      }

      const dir = path.join(process.cwd(), "public", "uploads", "covers");
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(path.join(dir, filename), buffer);
      return Response.json({ url: `/uploads/covers/${filename}`, filename });
    }

    if (kind === "text") {
      if (ext !== ".txt" && ext !== ".md") {
        return Response.json({ error: "Authorized text upload must be .txt or .md UTF-8 file." }, { status: 400 });
      }
      const textContent = buffer.toString("utf8");
      if (textContent.trim().length < 40) {
        return Response.json({ error: "Uploaded text file appears empty." }, { status: 400 });
      }
      return Response.json({ textContent });
    }

    return Response.json({ error: "Unsupported upload kind." }, { status: 400 });
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : "Upload failed." },
      { status: 500 }
    );
  }
}
