-- Migration 003: Auth (ЛР 9)
-- 1. Add role column to users (RBAC)
-- 2. Update seed users: real bcrypt hashes + roles
--    admin@example.com / admin12345 (admin)
--    user1@example.com / user112345 (user)
--    user2@example.com / user212345 (user)

ALTER TABLE users ADD COLUMN IF NOT EXISTS role VARCHAR(20) NOT NULL DEFAULT 'user';
CREATE INDEX IF NOT EXISTS idx_users_role ON users (role);

-- Real bcrypt hashes (cost 10) for demo accounts
UPDATE users SET password_hash = '$2b$10$66/4rKc4Iv6MQVslepaqyuswDhE7GaFd/RZiOXGRWfv3g.0c.Kfqy', role = 'admin' WHERE email = 'admin@example.com';
UPDATE users SET password_hash = '$2b$10$Jy.FZZS9KxZz8.LrYbovaefr9cuvIlfnsWZPfr7p0LOs66W3bcf.C', role = 'user' WHERE email = 'user1@example.com';
UPDATE users SET password_hash = '$2b$10$4Hemxzg.u0U4Ro.czjwM..JUlwz/w0PiajX6DRntmccaH.O0eLzZC', role = 'user' WHERE email = 'user2@example.com';
