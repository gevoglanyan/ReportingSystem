insert into public.flash_members (user_id)
select id from auth.users
where email in (
  'person1@example.com',
  'person2@example.com'
)
on conflict (user_id) do nothing;

select u.email, (m.user_id is not null) as is_member
from auth.users u left join public.flash_members m on m.user_id = u.id
order by u.email;
