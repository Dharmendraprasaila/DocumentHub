-- Basic permissions setup
-- Note: RLS policies should be configured in Supabase dashboard

-- Grant basic permissions
GRANT SELECT, INSERT, UPDATE, DELETE ON users TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON documents TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON reactions TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON comments TO authenticated;
GRANT SELECT ON courses TO authenticated;
GRANT SELECT ON regulations TO authenticated;
GRANT SELECT ON subjects TO authenticated;

