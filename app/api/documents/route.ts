import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import logger from "../../../lib/logger";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);

    // Read filters from query params
    const year = searchParams.get("year");
    const semester = searchParams.get("semester");
    const docType = searchParams.get("docType");
    const subjectId = searchParams.get("subjectId");
    const regulation = searchParams.get("regulation");
    const course = searchParams.get("course");
    const search = searchParams.get("search");
    const sort = searchParams.get("sort");
    
    const page = parseInt(searchParams.get("page") || "1", 10);
    const limit = parseInt(searchParams.get("limit") || "10", 10);
    const from = (page - 1) * limit;
    const to = from + limit - 1;

    // Base query
    let query = supabase
      .from("documents")
      .select(
        `
        *,
        subjects (
          year,
          semester,
          subject_code,
          subject_name,
          regulations ( code ),
          courses ( name )
        )
      `
      );

    if (docType) query = query.eq("doc_type", docType);
    if (subjectId) query = query.eq("subject_id", subjectId);
    if (year) query = query.eq("subjects.year", Number(year));
    if (semester) query = query.eq("subjects.semester", Number(semester));
    if (regulation) query = query.eq("subjects.regulations.code", regulation);
    if (course) query = query.eq("subjects.courses.name", course);
    
    if (search) {
      // Case-insensitive search on subject_name or subject_code
      query = query.or(
        `subjects.subject_name.ilike.%${search}%,subjects.subject_code.ilike.%${search}%`
      );
    }

    if (sort === "newest") {
      query = query.order("created_at", { ascending: false });
    } else if (sort === "oldest") {
      query = query.order("created_at", { ascending: true });
    } else if (sort === "title_asc") {
      query = query.order("title", { ascending: true });
    } else if (sort === "title_desc") {
      query = query.order("title", { ascending: false });
    } else {
      // default: newest first
      query = query.order("created_at", { ascending: false });
    }

    // Apply range
    query = query.range(from, to);

    const { data, error, count } = await query.select("*", { count: "exact" });
    if (error) throw error;

    // Add signed URLs
    const withUrls = await Promise.all(
      (data || []).map(async (doc) => {
        const { data: urlData } = await supabase.storage
          .from("documents")
          .createSignedUrl(doc.storage_path, 60 * 60); // 1 hr
        return { ...doc, url: urlData?.signedUrl ?? null };
      })
    );

    logger.info(
      { count: withUrls.length, year, semester, docType, subjectId, regulation, course, search, sort, page, limit },
      "documents_list_ok"
    );
    return NextResponse.json(
      {
        docs: withUrls,
        pagination: {
          page,
          limit,
          total: count ?? 0,
          totalPages: count ? Math.ceil(count / limit) : 1,
        },
      },
      { status: 200 }
    );
  } catch (err: any) {
    logger.error({ err }, "documents_list_failed");
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}