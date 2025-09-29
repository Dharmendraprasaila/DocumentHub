import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import logger from "../../../../lib/logger";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

export async function GET() {
  try {
    // Fetch docs metadata
    const { data, error } = await supabase.from("documents").select("*");
    if (error) throw error;

    // Generate signed URLs for each doc
    const withUrls = await Promise.all(
      data.map(async (doc) => {
        const { data: urlData } = await supabase.storage
          .from("documents")
          .createSignedUrl(doc.storage_path, 60 * 60); // 1 hr expiry

        return {
          ...doc,
          url: urlData?.signedUrl || null,
        };
      })
    );

    logger.info({ count: withUrls.length }, "Fetched documents");
    return NextResponse.json(withUrls, { status: 200 });
  } catch (err: any) {
    logger.error({ err }, "Failed to fetch documents");
    return NextResponse.json(
      { error: err.message || "Fetch failed" },
      { status: 500 }
    );
  }
}