# City on a Hill Centurion

Check-in, people, follow-up and growth analytics for the Centurion congregation. Built with Next.js, TypeScript and Supabase.

## Try it

Needs Node.js 22 or newer.

```bash
npm install
npm run dev
```

Open http://localhost:3000. With no Supabase project set, the app runs on invented sample data, needs no sign-in and saves nothing.

## Connect Supabase

1. Create a project at supabase.com.
2. In **SQL Editor**, paste all of `supabase/migrations/0001_init.sql` and run it once.
3. Copy `.env.example` to `.env.local` and fill in the project URL, publishable key and secret key. The secret key stays on the server; never commit it.
4. In **Authentication**, turn off new sign-ups. People join by invitation only. A login that was not invited sees nothing either way.
5. In **Authentication > URL Configuration**, set the Site URL to the address of this app.
6. In **Authentication > Email Templates**, change the link in two templates so it opens this app:
   - Invite user: `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=invite`
   - Reset password: `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=recovery`
7. Add your own sending address under **SMTP Settings**. Supabase's built-in email is only meant for testing.

### Create the first admin

In **Authentication > Users**, add a user with your email and a password. Then run this in the SQL Editor:

```sql
insert into public.staff (user_id, full_name, email, role)
select id, 'Your name', email, 'admin' from auth.users where email = 'you@example.com';
```

After that, invite everyone else from the **Team** page.

## Put it online

Any host that runs Next.js works. Set the four variables from `.env.example` **before** building, because the two public ones are fixed into the build. Phones only allow the camera on `https` addresses.

To install it on a phone, open the site and choose **Add to Home Screen**.

## Who can do what

| | Leader | Admin |
|---|---|---|
| Open services, check people in | Yes | Yes |
| Add, edit, import and export people | Yes | Yes |
| Follow up and write notes | Yes | Yes |
| Invite, remove and change roles | | Yes |
| Delete a person for good | | Yes |

These rules are enforced by the database (row-level security), not only by the screens.

## How it works

- `src/app` has the screens, `src/components` the shared parts, `src/lib` the logic.
- `src/lib/analytics.ts` holds every calculation. `src/lib/backend.ts` is the only file that talks to the Supabase tables from the browser.
- The last 400 days of services are loaded, so visit counts mean visits in that time.
- A check-in made without a connection waits on that device and is sent when it returns. Other changes need a connection.
- Someone is **missing** when they came to at least 3 of 10 Sundays and then missed the last 3. Marking them as contacted hides them for two weeks.
- A visitor becomes a **regular** on their fourth visit. Members are set by hand.
- Deleting a person removes their details, notes and attendance. Service totals stay the same.

## Check the code

```bash
npm test            # calculations, CSV, and the database access rules in a real Postgres engine
npm run typecheck
npm run build
```

## Personal information

Church membership is sensitive information under POPIA. The app records whether each person agreed to be listed, and asks for a guardian for anyone under 18. Before loading real names, agree with the church leaders who may see the register, how long records are kept, and which region the Supabase project is in.
