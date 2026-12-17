CREATE ROLE authenticated;
CREATE ROLE service_role;
CREATE TYPE user_profile AS (user_id text);
CREATE TABLE assignment (
 id uuid primary key default gen_random_uuid(), title text not null, period text not null,
 due_at timestamptz(3), priority text not null, form_link text not null, l3_ids text[], person_keys text[],
 people_snapshot jsonb, status text, notified_count int, published_at timestamptz,
 notify_status text default 'pending',notify_channel text,notify_error_code text,notify_message text,
 notify_sent_at timestamptz,notify_success_count int default 0,notify_failed_count int default 0,
 notify_results jsonb default '[]',extra_recipients jsonb,category text,
 _created_at timestamptz default now(), _created_by user_profile, _updated_at timestamptz default now(), _updated_by user_profile
);
CREATE TABLE roster_person (
 id uuid primary key default gen_random_uuid(), person_key text unique, name text, email text unique, open_id text, sort_order int,
 miaoda_user_id text, _created_at timestamptz default now(), _created_by user_profile, _updated_at timestamptz default now(), _updated_by user_profile
);
CREATE TABLE roster_entry (
 id uuid primary key default gen_random_uuid(),person_key text,track_l3_id text,track_l3_name text,track_group_id text,track_group_name text,department text,sort_order int,
 _created_at timestamptz default now(), _created_by user_profile, _updated_at timestamptz default now(), _updated_by user_profile,
 unique(person_key,track_group_id)
);
