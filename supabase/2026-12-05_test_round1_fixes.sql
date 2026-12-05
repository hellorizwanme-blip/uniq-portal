-- UniQ test round 1: database fixes. Review, then run once in Supabase → SQL Editor.

-- ISSUE-11: parent sidebar "Waiting on the teacher" needs pending report requests.
CREATE OR REPLACE FUNCTION public.parent_overview(p_session_id text)
 RETURNS json LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
declare v_fam text;
begin
  select family_id into v_fam from parent_sessions
   where session_id = p_session_id and verified_until > now() and (locked_until is null or locked_until < now());
  if v_fam is null then return json_build_object('ok', false); end if;
  return json_build_object('ok', true,
    'meetings', (select coalesce(json_agg(x order by x.date, x.start), '[]') from (
        select b.booking_id, b.type, b.date, b.start, b.status, b.teacher_reply, t.name teacher, t.subjects, b.student_name
          from bookings b left join teachers t on t.teacher_id = b.teacher_id
         where b.family_id = v_fam and b.status in ('Requested','Confirmed','Declined')
           and b.date::date >= (now() at time zone 'Asia/Karachi')::date - 3) x),
    'replies', (select coalesce(json_agg(x order by x.at desc), '[]') from (
        select tm.id, tm.topic, left(regexp_replace(tm.message, '^\s*(\[URGENT\]\s*)?(\[PHONE\]\s*)?(\[PIN\]\s*)?', ''), 300) question, tm.reply, coalesce(tm.replied_at, tm.created_at) at, tm.status, tm.parent_seen,
               (select name from teachers where teacher_id = coalesce(tm.replied_by, tm.teacher_id)) teacher
          from teacher_messages tm where tm.family_id = v_fam order by tm.created_at desc limit 15) x),
    'reports', (select coalesce(json_agg(x order by x.at desc), '[]') from (
        select r.draft report, r.teacher_note, r.decided_at at from report_requests r
         where r.family_id = v_fam and r.status = 'Approved' and r.draft not like 'DRAFT (demo)%' order by r.decided_at desc limit 3) x),
    'pending_reports', (select coalesce(json_agg(x order by x.at desc), '[]') from (
        select r.id, r.created_at at from report_requests r
         where r.family_id = v_fam and r.status = 'Pending' order by r.created_at desc limit 5) x)
  );
end $function$;

-- ISSUE-05: one open meeting per family per teacher. A new request replaces the older open one and frees its slot.
CREATE OR REPLACE FUNCTION public.request_booking(p_family_id text, p_slot_id text, p_reason text DEFAULT NULL::text)
 RETURNS json LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
declare v_slot record; v_stu record; v_id text; v_old record; v_replaced text := null;
begin
  if coalesce(p_family_id,'') = '' or coalesce(p_slot_id,'') = '' then return json_build_object('status','none'); end if;
  select * into v_slot from slots where slot_id = p_slot_id for update;
  if v_slot.slot_id is null then return json_build_object('status','unknown_slot'); end if;
  if v_slot.status <> 'Open' then return json_build_object('status','not_free'); end if;
  for v_old in select * from bookings
     where family_id = p_family_id and teacher_id is not distinct from v_slot.teacher_id
       and status in ('Requested','Confirmed') and date::date >= (now() at time zone 'Asia/Karachi')::date
  loop
    update bookings set status = 'Cancelled', teacher_reply = coalesce(teacher_reply, 'Replaced by a new request')
     where booking_id = v_old.booking_id;
    update slots set status = 'Open' where slot_id = v_old.slot_id;
    v_replaced := v_old.booking_id;
  end loop;
  select * into v_stu from students where family_id = p_family_id order by student_id limit 1;
  v_id := 'B-' || lpad(((select count(*) from bookings) + 1)::text, 3, '0');
  while exists (select 1 from bookings where booking_id = v_id) loop v_id := v_id || 'x'; end loop;
  insert into bookings(booking_id, slot_id, type, date, start, family_id, student_id, student_name, teacher_id, reason, status, requested_at)
  values (v_id, v_slot.slot_id, v_slot.type, v_slot.date, v_slot.start, p_family_id, v_stu.student_id, v_stu.name, v_slot.teacher_id,
          left(coalesce(p_reason,''),300), 'Requested', to_char(now() at time zone 'Asia/Karachi','YYYY-MM-DD HH24:MI'));
  update slots set status = 'Held' where slot_id = v_slot.slot_id;
  return json_build_object('status','requested','booking_id',v_id,'slot',v_slot.date||' '||v_slot.start,'replaced',v_replaced);
end $function$;

-- ISSUE-13: remove the "(demo)" tag from seeded teacher replies.
update teacher_messages set reply = trim(regexp_replace(reply, '\s*\(demo\)\s*', ' ', 'g')) where reply ilike '%(demo)%';
