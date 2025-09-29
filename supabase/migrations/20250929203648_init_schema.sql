-- =========================
-- DocuShare Initial Schema
-- =========================

-- Users table (mirrors Clerk user_id)
create table users (
  id uuid primary key,
  email text unique not null,
  name text,
  phone text,
  avatar_url text,
  theme text check (theme in ('light','dark')) default 'light',
  role text check (role in ('user','admin')) default 'user',
  created_at timestamptz default now()
);

-- Courses
create table courses (
  id uuid primary key default gen_random_uuid(),
  name text unique not null
);

-- Regulations
create table regulations (
  id uuid primary key default gen_random_uuid(),
  code text unique not null
);

-- Subjects
create table subjects (
  id uuid primary key default gen_random_uuid(),
  course_id uuid references courses(id) on delete cascade,
  regulation_id uuid references regulations(id) on delete cascade,
  year int check (year between 1 and 4),
  semester int check (semester in (1,2)),
  subject_code text not null,
  subject_name text not null,
  unique(course_id, regulation_id, year, semester, subject_code)
);

-- Documents
create table documents (
  id uuid primary key default gen_random_uuid(),
  uploader_id uuid references users(id) on delete cascade,
  subject_id uuid references subjects(id) on delete cascade,
  doc_type text not null,
  title text not null,
  description text,
  file_ext text not null,
  mime_type text not null,
  size_bytes bigint not null,
  content_sha256 text not null unique,
  storage_path text not null,
  is_public boolean default true,
  created_at timestamptz default now()
);

-- Document stats (denormalized for speed)
create table doc_stats (
  document_id uuid primary key references documents(id) on delete cascade,
  views_count int default 0,
  downloads_count int default 0,
  reactions_count int default 0,
  comments_count int default 0
);

-- Reactions
create table reactions (
  id uuid primary key default gen_random_uuid(),
  document_id uuid references documents(id) on delete cascade,
  user_id uuid references users(id) on delete cascade,
  reaction text check (reaction in ('heart','smile','like')),
  unique(document_id, user_id)
);

-- Comments
create table comments (
  id uuid primary key default gen_random_uuid(),
  document_id uuid references documents(id) on delete cascade,
  user_id uuid references users(id) on delete cascade,
  parent_comment_id uuid references comments(id) on delete cascade,
  body text not null,
  created_at timestamptz default now()
);

-- Moderation flags
create table moderation_flags (
  id uuid primary key default gen_random_uuid(),
  document_id uuid references documents(id) on delete cascade,
  user_id uuid references users(id) on delete cascade,
  reason text,
  status text default 'pending'
);

-- Audit events
create table audit_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references users(id) on delete set null,
  action text not null,
  target_type text not null,
  target_id uuid,
  metadata jsonb,
  created_at timestamptz default now()
);

-- Indexes
create index idx_documents_subject_id_created_at on documents(subject_id, created_at desc);
create index idx_documents_doc_type on documents(doc_type);
create index idx_documents_content_sha256 on documents(content_sha256);
create index idx_subjects_code on subjects(subject_code);
create index idx_audit_created_at on audit_events(created_at desc);


