-- Run after hosted_setup.sql, once the three demo users exist in Authentication > Users.
select private.reset_demo_data();

-- Shortly after midnight Central: re-date the demo, but only while nobody has changed it.
create extension if not exists pg_cron;
select cron.schedule('refresh-untouched-demo', '5 6 * * *', 'select private.refresh_demo_if_untouched()');
