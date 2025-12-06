import { createClient } from "@/lib/supabase/server"
import { NextResponse } from "next/server"

const MAX_USERS = 100

export async function GET() {
  try {
    const supabase = await createClient()
    const { count, error } = await supabase
      .from("users")
      .select("*", { count: "exact", head: true })

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({
      count: count ?? 0,
      max: MAX_USERS,
      isFull: (count ?? 0) >= MAX_USERS,
      remaining: Math.max(0, MAX_USERS - (count ?? 0))
    })
  } catch (e) {
    return NextResponse.json({ error: String(e) }, { status: 500 })
  }
}
