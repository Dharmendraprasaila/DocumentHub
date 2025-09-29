// app/api/upload/route.ts
import { NextRequest, NextResponse } from "next/server";
import { supabaseServer } from "../../../lib/supabase";
import logger from "../../../lib/logger";
import crypto from "crypto";

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const file = formData.get("file") as File | null;
    const subjectId = formData.get("subjectId") as string;
    const docType = formData.get("docType") as string;
    const title = formData.get("title") as string;
    const description = formData.get("description") as string | null;

    if (!file || !subjectId || !docType || !title) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    // SHA-256 for deduplication
    const hash = crypto.createHash("sha256").update(buffer).digest("hex");

    const supabase = supabaseServer();

    // Check dedup
    const { data: existingDoc, error: dupErr } = await supabase
      .from("documents")
      .select("id")
      .eq("content_sha256", hash)
      .single();

    if (dupErr && dupErr.code !== "PGRST116") {
      logger.error({ dupErr }, "Error checking duplicates");
      return NextResponse.json({ error: "DB error" }, { status: 500 });
    }

    if (existingDoc) {
      return NextResponse.json({ message: "This file is already uploaded" }, { status: 200 });
    }

    // Save to storage
    const path = `docs/${hash}.${file.type.split("/").pop()}`;
    const { error: uploadErr } = await supabase.storage
      .from("documents")
      .upload(path, buffer, {
        contentType: file.type,
        upsert: true,
      });

    if (uploadErr) {
      logger.error({ uploadErr }, "Error uploading to storage");
      return NextResponse.json({ error: "Upload failed" }, { status: 500 });
    }

    // Insert metadata
    const { error: insertErr } = await supabase.from("documents").insert({
      uploader_id: (req as any).auth?.userId, // Clerk user
      subject_id: subjectId,
      doc_type: docType,
      title,
      description,
      file_ext: file.type.split("/").pop(),
      mime_type: file.type,
      size_bytes: buffer.length,
      content_sha256: hash,
      storage_path: path,
    });

    if (insertErr) {
      logger.error({ insertErr }, "Error inserting metadata");
      return NextResponse.json({ error: "DB insert failed" }, { status: 500 });
    }

    logger.info({ title, hash }, "File uploaded successfully");

    return NextResponse.json({ message: "File uploaded successfully" }, { status: 201 });
  } catch (err) {
    logger.error({ err }, "Unexpected error");
    return NextResponse.json({ error: "Unexpected error" }, { status: 500 });
  }
}

