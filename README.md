# MAIM - Millennial American Instant Messenger

A nostalgic AIM-style instant messenger. Chat with friends like it's 1999.

![MAIM](public/og-image.png)

## Features

- Real-time messaging with friends
- Chat rooms (invite-only)
- Status messages & away messages with auto-reply
- Typing indicators
- Classic AIM sounds (door open/close, message ding)
- Draggable windows
- 100 user cap

## Tech Stack

- Next.js 15 + React 19 + TypeScript
- Supabase (Auth, Postgres, Realtime)
- Dexie.js (IndexedDB for local message storage)
- Tailwind CSS

## Setup

1. Clone the repo
2. Install dependencies:
   ```bash
   npm install
   ```
3. Create `.env.local` with your Supabase credentials:
   ```
   NEXT_PUBLIC_SUPABASE_URL=your_supabase_url
   NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
   ```
4. Run the dev server:
   ```bash
   npm run dev
   ```

## Database

Set up the following tables in Supabase:

- `users` - User profiles
- `friends` - Bidirectional friendships
- `friend_requests` - Pending friend requests
- `rooms` - Chat rooms
- `room_members` - Room membership
- `room_messages` - Room message history

## License

MIT
