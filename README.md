# UniQ Teacher Portal

Next.js + Supabase Auth. Pages: Homework & notices, Marks (+ Release), Meetings (confirm/decline), Parent messages (reply), Reports (approve).

## Deploy (Vercel)
Set environment variables `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` (see `.env.example`).

## Teacher logins
Supabase → Authentication → Users → Add user (tick *Auto Confirm User*) with the teacher's email from `teachers.email`.
The account links to the teacher row automatically. Access is enforced by RLS + `portal_*` RPCs in Supabase.
