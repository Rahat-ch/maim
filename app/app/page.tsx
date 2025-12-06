import { createClient } from "@/lib/supabase/server"
import BuddyListClient from "./BuddyListClient"

export default async function BuddyListPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  const { data: profile } = await supabase
    .from("users")
    .select("username, status, is_away, away_message")
    .eq("id", user?.id)
    .single()

  return (
    <BuddyListClient
      userId={user?.id || ""}
      username={profile?.username || "User"}
      status={profile?.status || ""}
      isAway={profile?.is_away || false}
      awayMessage={profile?.away_message || ""}
    />
  )
}
