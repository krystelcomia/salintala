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
      return Response.json({ error: "Walang na-upload na file." }, { status: 400 });
    }

    if (file.size > 5 * 1024 * 1024) {
      return Response.json({ error: "Lumampas sa 5MB limitasyon ang laki ng file." }, { status: 400 });
    }

    const ext = path.extname(file.name).toLowerCase();
    const buffer = Buffer.from(await file.arrayBuffer());

    if (kind === "cover") {
      const allowedImageExts = [".jpg", ".jpeg", ".png", ".webp"];
      if (!allowedImageExts.includes(ext)) {
        return Response.json({ error: "Ang pabalat ay dapat .jpg, .jpeg, .png, o .webp." }, { status: 400 });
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
              "Kinakailangan ang Vercel Blob store (BLOB_READ_WRITE_TOKEN) sa pag-upload ng file sa Vercel. Maaari ka ring magdikit ng beripikadong HTTPS URL ng pabalat.",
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
        return Response.json({ error: "Ang awtorisadong teksto ay dapat .txt o .md UTF-8 file." }, { status: 400 });
      }
      const textContent = buffer.toString("utf8");
      if (textContent.trim().length < 40) {
        return Response.json({ error: "Mukhang walang laman ang na-upload na text file." }, { status: 400 });
      }
      return Response.json({ textContent });
    }

    return Response.json({ error: "Hindi suportadong uri ng pag-upload." }, { status: 400 });
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : "Upload failed." },
      { status: 500 }
    );
  }
}
