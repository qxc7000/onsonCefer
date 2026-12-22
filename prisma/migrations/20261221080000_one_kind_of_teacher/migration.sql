-- One kind of teacher.
--
-- Teachers are Telegram users with a TeacherRole row. The password
-- accounts that used to mark — role WRITING_TEACHER or SPEAKING_TEACHER —
-- are deactivated here, which is what the panel already does to a teacher
-- who is replaced: the row stays, because the marks it gave are
-- attributed to it and the audit log names it.
--
-- The two enum values stay in the database for the same reason. The
-- application refuses them (see isRole in src/lib/admin/roles.ts), so no
-- cookie and no password can become one again.
UPDATE "User"
SET "active" = false
WHERE "role" <> 'SUPERADMIN' AND "active" = true;
