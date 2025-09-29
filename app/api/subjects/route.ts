import { NextRequest, NextResponse } from "next/server";
import { supabaseServer } from "../../../lib/supabase";
import logger from "../../../lib/logger";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const distinct = searchParams.get("distinct");

    const supabase = supabaseServer();

    if (distinct === "regulation" || distinct === "course") {
      const { data, error } = await supabase
        .from("subjects")
        .select(`
          regulations ( code ),
          courses ( name )
        `)
        .not(distinct === "regulation" ? "regulations.code" : "courses.name", "is", null);

      if (error) throw error;

      // Extract and dedupe values
      const values = data
        .map((item: any) => 
          distinct === "regulation" ? item.regulations?.code : item.courses?.name
        )
        .filter(Boolean);
      const unique = Array.from(new Set(values)).sort();
      
      return NextResponse.json(unique, { status: 200 });
    }

    const { data, error } = await supabase
      .from("subjects")
      .select(`
        id, 
        year, 
        semester, 
        subject_code, 
        subject_name,
        regulations ( code ),
        courses ( name )
      `)
      .order("year", { ascending: true })
      .order("semester", { ascending: true })
      .order("subject_code", { ascending: true });

    if (error) throw error;

    logger.info({ count: data?.length ?? 0 }, "subjects_list_ok");
    return NextResponse.json(data ?? [], { status: 200 });
  } catch (err: any) {
    logger.error({ err }, "subjects_list_failed");
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}