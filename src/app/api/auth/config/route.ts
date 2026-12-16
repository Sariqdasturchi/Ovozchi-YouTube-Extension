import { NextRequest, NextResponse } from "next/server";
import { corsHeaders } from "@/lib/api/guard";

/**
 * Public Supabase settings the extension needs for Google sign-in.
 * SUPABASE_ANON_KEY is the public "anon"/"publishable" key, safe to share;
 * never the service role key.
 */

export async function OPTIONS(request: NextRequest) {
  return new NextResponse(null, {
    status: 204,
    headers: corsHeaders(request, "GET, OPTIONS"),
  });
}

export async function GET(request: NextRequest) {
  const supabaseUrl = process.env.SUPABASE_URL?.trim().replace(/\/$/, "") || "";
  const supabaseAnonKey = process.env.SUPABASE_ANON_KEY?.trim() || "";
  return NextResponse.json(
    {
      authEnabled: Boolean(supabaseUrl && supabaseAnonKey),
      supabaseUrl: supabaseAnonKey ? supabaseUrl : "",
      supabaseAnonKey,
    },
    { headers: corsHeaders(request, "GET, OPTIONS") }
  );
}
