-- SALINTALA PostgreSQL / Supabase Reference Schema with Row-Level Security (RLS)
-- Note: Local self-contained runtime uses SQLite (src/lib/db.ts) with equivalent server-enforced RBAC & ownership policies.

CREATE TABLE IF NOT EXISTS profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  student_id TEXT UNIQUE,
  email TEXT NOT NULL UNIQUE,
  username TEXT NOT NULL UNIQUE,
  role TEXT NOT NULL CHECK (role IN ('student', 'admin')) DEFAULT 'student',
  status TEXT NOT NULL CHECK (status IN ('active', 'deactivated', 'restricted')) DEFAULT 'active',
  restriction_reason TEXT DEFAULT '',
  bio TEXT DEFAULT '',
  preferred_genres JSONB DEFAULT '[]'::jsonb,
  theme_preference TEXT CHECK (theme_preference IN ('light', 'dark')) DEFAULT 'light',
  terms_accepted_at TIMESTAMPTZ,
  last_login_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS genres (
  id BIGSERIAL PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL UNIQUE,
  description TEXT DEFAULT '',
  display_order INT NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS books (
  id BIGSERIAL PRIMARY KEY,
  title TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  author TEXT NOT NULL,
  description TEXT NOT NULL,
  synopsis TEXT NOT NULL,
  keywords TEXT DEFAULT '',
  genre_id BIGINT NOT NULL REFERENCES genres(id),
  cover_url TEXT NOT NULL,
  publication_year INT,
  language TEXT NOT NULL DEFAULT 'Tagalog / Filipino',
  reading_type TEXT NOT NULL CHECK (reading_type IN ('hosted', 'external', 'preview')) DEFAULT 'hosted',
  publication_status TEXT NOT NULL CHECK (publication_status IN ('published', 'draft', 'archived')) DEFAULT 'published',
  is_featured BOOLEAN NOT NULL DEFAULT FALSE,
  estimated_reading_minutes INT NOT NULL DEFAULT 15,
  total_views BIGINT NOT NULL DEFAULT 0,
  created_by UUID REFERENCES profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS book_sources (
  id BIGSERIAL PRIMARY KEY,
  book_id BIGINT NOT NULL UNIQUE REFERENCES books(id) ON DELETE CASCADE,
  source_name TEXT NOT NULL,
  source_url TEXT NOT NULL,
  reading_url TEXT NOT NULL,
  copyright_status TEXT NOT NULL,
  license_info TEXT NOT NULL,
  availability_type TEXT NOT NULL CHECK (availability_type IN ('full-text', 'preview', 'external-link')) DEFAULT 'full-text',
  is_verified BOOLEAN NOT NULL DEFAULT FALSE,
  verified_at TIMESTAMPTZ,
  external_identifier TEXT DEFAULT ''
);

CREATE TABLE IF NOT EXISTS book_chapters (
  id BIGSERIAL PRIMARY KEY,
  book_id BIGINT NOT NULL REFERENCES books(id) ON DELETE CASCADE,
  chapter_number INT NOT NULL,
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  word_count INT NOT NULL DEFAULT 0,
  estimated_minutes INT NOT NULL DEFAULT 5,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (book_id, chapter_number)
);

CREATE TABLE IF NOT EXISTS reading_progress (
  id BIGSERIAL PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  book_id BIGINT NOT NULL REFERENCES books(id) ON DELETE CASCADE,
  current_chapter_id BIGINT REFERENCES book_chapters(id) ON DELETE SET NULL,
  current_chapter_number INT NOT NULL DEFAULT 1,
  scroll_offset_ratio DOUBLE PRECISION NOT NULL DEFAULT 0,
  progress_percent DOUBLE PRECISION NOT NULL DEFAULT 0,
  status TEXT NOT NULL CHECK (status IN ('want_to_read', 'reading', 'completed')) DEFAULT 'reading',
  is_favorite BOOLEAN NOT NULL DEFAULT FALSE,
  total_reading_seconds INT NOT NULL DEFAULT 0,
  last_position_label TEXT DEFAULT '',
  external_opened_at TIMESTAMPTZ,
  started_at TIMESTAMPTZ,
  last_read_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, book_id)
);

CREATE TABLE IF NOT EXISTS reading_sessions (
  id BIGSERIAL PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  book_id BIGINT NOT NULL REFERENCES books(id) ON DELETE CASCADE,
  chapter_id BIGINT REFERENCES book_chapters(id) ON DELETE SET NULL,
  started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  ended_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  duration_seconds INT NOT NULL DEFAULT 0,
  progress_after DOUBLE PRECISION NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS bookmarks (
  id BIGSERIAL PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  book_id BIGINT NOT NULL REFERENCES books(id) ON DELETE CASCADE,
  chapter_id BIGINT REFERENCES book_chapters(id) ON DELETE CASCADE,
  chapter_number INT NOT NULL DEFAULT 1,
  position_ratio DOUBLE PRECISION NOT NULL DEFAULT 0,
  note TEXT DEFAULT '',
  excerpt TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS book_reviews (
  id BIGSERIAL PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  book_id BIGINT NOT NULL REFERENCES books(id) ON DELETE CASCADE,
  rating INT NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment TEXT NOT NULL,
  is_hidden BOOLEAN NOT NULL DEFAULT FALSE,
  hidden_reason TEXT DEFAULT '',
  moderated_by UUID REFERENCES profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, book_id)
);

CREATE TABLE IF NOT EXISTS review_likes (
  id BIGSERIAL PRIMARY KEY,
  review_id BIGINT NOT NULL REFERENCES book_reviews(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (review_id, user_id)
);

CREATE TABLE IF NOT EXISTS book_requests (
  id BIGSERIAL PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  author TEXT DEFAULT '',
  genre_name TEXT NOT NULL,
  source_url TEXT DEFAULT '',
  reason TEXT NOT NULL,
  additional_message TEXT DEFAULT '',
  status TEXT NOT NULL CHECK (status IN ('pending', 'under_review', 'approved', 'added_to_library', 'rejected')) DEFAULT 'pending',
  admin_response TEXT DEFAULT '',
  linked_book_id BIGINT REFERENCES books(id) ON DELETE SET NULL,
  reviewed_by UUID REFERENCES profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS notifications (
  id BIGSERIAL PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  type TEXT NOT NULL,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  link_url TEXT DEFAULT '',
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS admin_activity_logs (
  id BIGSERIAL PRIMARY KEY,
  admin_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  action TEXT NOT NULL,
  target_type TEXT NOT NULL,
  target_id TEXT DEFAULT '',
  details TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Enable Row-Level Security
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE books ENABLE ROW LEVEL SECURITY;
ALTER TABLE reading_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE reading_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE bookmarks ENABLE ROW LEVEL SECURITY;
ALTER TABLE book_reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE book_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE admin_activity_logs ENABLE ROW LEVEL SECURITY;

-- Example RLS Policies
CREATE POLICY "Students view own profile or admins view all" ON profiles
  FOR SELECT USING (auth.uid() = id OR EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role = 'admin'));

CREATE POLICY "Published books readable by all authenticated users" ON books
  FOR SELECT USING (publication_status = 'published' OR EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role = 'admin'));

CREATE POLICY "Admins manage books" ON books
  FOR ALL USING (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role = 'admin'));

CREATE POLICY "Students manage own reading progress" ON reading_progress
  FOR ALL USING (auth.uid() = user_id);

CREATE POLICY "Admins read all reading progress" ON reading_progress
  FOR SELECT USING (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role = 'admin'));

CREATE POLICY "Students manage own bookmarks" ON bookmarks
  FOR ALL USING (auth.uid() = user_id);

CREATE POLICY "Students manage own reviews" ON book_reviews
  FOR ALL USING (auth.uid() = user_id);

CREATE POLICY "Students manage own book requests" ON book_requests
  FOR ALL USING (auth.uid() = user_id);

CREATE POLICY "Users read own notifications" ON notifications
  FOR ALL USING (auth.uid() = user_id);
