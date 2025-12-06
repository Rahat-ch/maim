-- MAIM Supabase Schema
-- Run this in Supabase SQL Editor

-- Users table (extends auth.users)
CREATE TABLE public.users (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  username TEXT UNIQUE NOT NULL,
  email TEXT UNIQUE NOT NULL,
  avatar_url TEXT,
  status TEXT DEFAULT '',
  away_message TEXT DEFAULT '',
  is_away BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Friend requests
CREATE TABLE public.friend_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  from_user UUID REFERENCES public.users(id) ON DELETE CASCADE,
  to_user UUID REFERENCES public.users(id) ON DELETE CASCADE,
  status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'rejected')),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(from_user, to_user)
);

-- Friends (bidirectional)
CREATE TABLE public.friends (
  user_id UUID REFERENCES public.users(id) ON DELETE CASCADE,
  friend_id UUID REFERENCES public.users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  PRIMARY KEY (user_id, friend_id)
);

-- Blocks
CREATE TABLE public.blocks (
  blocker_id UUID REFERENCES public.users(id) ON DELETE CASCADE,
  blocked_id UUID REFERENCES public.users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  PRIMARY KEY (blocker_id, blocked_id)
);

-- Chat rooms
CREATE TABLE public.rooms (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  created_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Room members
CREATE TABLE public.room_members (
  room_id UUID REFERENCES public.rooms(id) ON DELETE CASCADE,
  user_id UUID REFERENCES public.users(id) ON DELETE CASCADE,
  invited_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
  joined_at TIMESTAMPTZ DEFAULT NOW(),
  PRIMARY KEY (room_id, user_id)
);

-- Buddy groups (for organizing buddy list)
CREATE TABLE public.buddy_groups (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES public.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  sort_order INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Buddy group members
CREATE TABLE public.buddy_group_members (
  group_id UUID REFERENCES public.buddy_groups(id) ON DELETE CASCADE,
  friend_id UUID REFERENCES public.users(id) ON DELETE CASCADE,
  PRIMARY KEY (group_id, friend_id)
);

-- Function for user count check (100 user cap)
CREATE OR REPLACE FUNCTION public.get_user_count()
RETURNS INTEGER AS $$
  SELECT COUNT(*)::INTEGER FROM public.users;
$$ LANGUAGE SQL SECURITY DEFINER;

-- Trigger to create user profile on signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.users (id, username, email)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'username', split_part(NEW.email, '@', 1)),
    NEW.email
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Enable RLS on all tables
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.friend_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.friends ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.blocks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.room_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.buddy_groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.buddy_group_members ENABLE ROW LEVEL SECURITY;

-- RLS Policies

-- Users: anyone can read, only owner can update
CREATE POLICY "Users are viewable by everyone" ON public.users
  FOR SELECT USING (true);

CREATE POLICY "Users can update own record" ON public.users
  FOR UPDATE USING (auth.uid() = id);

-- Friend requests: see own, create from self, update if recipient
CREATE POLICY "View own friend requests" ON public.friend_requests
  FOR SELECT USING (auth.uid() = from_user OR auth.uid() = to_user);

CREATE POLICY "Create friend requests from self" ON public.friend_requests
  FOR INSERT WITH CHECK (auth.uid() = from_user);

CREATE POLICY "Recipient can update request status" ON public.friend_requests
  FOR UPDATE USING (auth.uid() = to_user);

CREATE POLICY "Either party can delete request" ON public.friend_requests
  FOR DELETE USING (auth.uid() = from_user OR auth.uid() = to_user);

-- Friends: see where you're involved
CREATE POLICY "View own friendships" ON public.friends
  FOR SELECT USING (auth.uid() = user_id OR auth.uid() = friend_id);

CREATE POLICY "Insert friendships" ON public.friends
  FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Delete own friendships" ON public.friends
  FOR DELETE USING (auth.uid() = user_id);

-- Blocks: only blocker can see/manage
CREATE POLICY "View own blocks" ON public.blocks
  FOR SELECT USING (auth.uid() = blocker_id);

CREATE POLICY "Create blocks" ON public.blocks
  FOR INSERT WITH CHECK (auth.uid() = blocker_id);

CREATE POLICY "Delete own blocks" ON public.blocks
  FOR DELETE USING (auth.uid() = blocker_id);

-- Rooms: see rooms you're a member of
CREATE POLICY "View joined rooms" ON public.rooms
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM public.room_members WHERE room_id = rooms.id AND user_id = auth.uid())
  );

CREATE POLICY "Create rooms" ON public.rooms
  FOR INSERT WITH CHECK (auth.uid() = created_by);

CREATE POLICY "Creator can delete room" ON public.rooms
  FOR DELETE USING (auth.uid() = created_by);

-- Room members: see members of rooms you're in
CREATE POLICY "View room members" ON public.room_members
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM public.room_members rm WHERE rm.room_id = room_members.room_id AND rm.user_id = auth.uid())
  );

CREATE POLICY "Room creator can add members" ON public.room_members
  FOR INSERT WITH CHECK (
    EXISTS (SELECT 1 FROM public.rooms WHERE id = room_id AND created_by = auth.uid())
    OR user_id = auth.uid()
  );

CREATE POLICY "Self or creator can remove members" ON public.room_members
  FOR DELETE USING (
    user_id = auth.uid()
    OR EXISTS (SELECT 1 FROM public.rooms WHERE id = room_id AND created_by = auth.uid())
  );

-- Buddy groups: only owner can manage
CREATE POLICY "View own buddy groups" ON public.buddy_groups
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Create own buddy groups" ON public.buddy_groups
  FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Update own buddy groups" ON public.buddy_groups
  FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "Delete own buddy groups" ON public.buddy_groups
  FOR DELETE USING (auth.uid() = user_id);

-- Buddy group members: only group owner can manage
CREATE POLICY "View own buddy group members" ON public.buddy_group_members
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM public.buddy_groups WHERE id = group_id AND user_id = auth.uid())
  );

CREATE POLICY "Manage own buddy group members" ON public.buddy_group_members
  FOR INSERT WITH CHECK (
    EXISTS (SELECT 1 FROM public.buddy_groups WHERE id = group_id AND user_id = auth.uid())
  );

CREATE POLICY "Delete own buddy group members" ON public.buddy_group_members
  FOR DELETE USING (
    EXISTS (SELECT 1 FROM public.buddy_groups WHERE id = group_id AND user_id = auth.uid())
  );

-- Create avatars storage bucket
INSERT INTO storage.buckets (id, name, public) VALUES ('avatars', 'avatars', true);

-- Storage policies for avatars
CREATE POLICY "Avatar images are publicly accessible" ON storage.objects
  FOR SELECT USING (bucket_id = 'avatars');

CREATE POLICY "Users can upload their own avatar" ON storage.objects
  FOR INSERT WITH CHECK (bucket_id = 'avatars' AND auth.uid()::text = (storage.foldername(name))[1]);

CREATE POLICY "Users can update their own avatar" ON storage.objects
  FOR UPDATE USING (bucket_id = 'avatars' AND auth.uid()::text = (storage.foldername(name))[1]);

CREATE POLICY "Users can delete their own avatar" ON storage.objects
  FOR DELETE USING (bucket_id = 'avatars' AND auth.uid()::text = (storage.foldername(name))[1]);
