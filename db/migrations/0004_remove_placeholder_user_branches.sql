-- 0004: remove placeholder user branch records.
--
-- User-scoped branches must come from real Xata branch operations. The app no
-- longer stores fabricated branch URLs.

drop table if exists user_branches cascade;
