# Demo Role Provisioning (Supabase SQL Editor)

Never commit passwords or expose role elevation in public signup routes.

1. In Supabase Dashboard → **Authentication → Users**, create 3 test users (e.g. `tourist@demo.placepulse.local`, `authority@demo.placepulse.local`, `field@demo.placepulse.local`).
2. The `on_auth_user_created` trigger automatically inserts each user into `public.profiles` with the safe default role **`tourist`**.
3. Run the SQL below in **SQL Editor** to elevate the staff demo accounts (replace placeholder emails with the ones you created):

```sql
update public.profiles
set role = 'authority',
    full_name = 'Demo Destination Authority',
    assigned_destination_id = '11111111-1111-1111-1111-111111111111'
where email = 'authority@demo.placepulse.local';

update public.profiles
set role = 'field_worker',
    full_name = 'Demo Field Crew Lead',
    assigned_destination_id = '11111111-1111-1111-1111-111111111111',
    assigned_zone_id = '22222222-2222-2222-2222-000000000001'
where email = 'field@demo.placepulse.local';

-- Optional: assign demo tasks so the field worker immediately sees them in /field
update public.tasks
set assigned_to = (select id from public.profiles where email = 'field@demo.placepulse.local')
where is_demo = true and status in ('pending', 'accepted', 'in_progress');
```

Verify role assignments:

```sql
select email, role, assigned_zone_id from public.profiles order by created_at desc;
```
