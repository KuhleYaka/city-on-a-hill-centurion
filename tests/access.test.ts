// Runs the real migration in Postgres and checks who can do what.
import { readFileSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'
import { beforeAll, expect, test } from 'vitest'

const ADMIN = '00000000-0000-0000-0000-00000000000a', LEADER = '00000000-0000-0000-0000-00000000000b', STRANGER = '00000000-0000-0000-0000-00000000000c'
const P = '10000000-0000-0000-0000-000000000001', db = new PGlite()
async function as<T = Record<string, unknown>>(who: string | null, sql: string) {
  return db.transaction(async tx => {
    await tx.exec(`select set_config('request.uid','${who ?? ''}',true); set local role ${who ? 'authenticated' : 'anon'}`)
    return (await tx.query<T>(sql)).rows
  })
}
beforeAll(async () => {
  await db.exec(`create role anon; create role authenticated; create role service_role; create schema auth; create table auth.users(id uuid primary key);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.uid',true),'')::uuid $$;
    grant usage on schema auth, public to anon, authenticated; grant execute on function auth.uid() to anon, authenticated; create publication supabase_realtime;`)
  await db.exec(readFileSync('supabase/migrations/0001_init.sql', 'utf8'))
  await db.exec(`insert into auth.users values ('${ADMIN}'),('${LEADER}'),('${STRANGER}');
    insert into staff values ('${ADMIN}','Ada Admin','a@x.test','admin'),('${LEADER}','Leo Leader','l@x.test','leader');
    insert into people(id,first_name,last_name) values ('${P}','Thandi','Test');
    insert into services(id,name,service_date) select ('20000000-0000-0000-0000-00000000000'||n)::uuid,'Sunday',date '2026-11-01'+7*n from generate_series(1,5) n;`)
})
test('signed-out visitors and logins without a staff row see nothing', async () => {
  for (const t of ['people', 'services', 'checkins', 'notes', 'staff', 'deletion_log']) {
    await expect(as(null, `select * from ${t}`)).rejects.toThrow(/permission denied/)
    expect(await as(STRANGER, `select * from ${t}`)).toEqual([])
  }
  await expect(as(STRANGER, `insert into people(first_name,last_name) values ('A','B')`)).rejects.toThrow(/row-level security/)
})
test('a stranger cannot make themselves staff, and a leader cannot become an admin', async () => {
  await expect(as(STRANGER, `insert into staff values ('${STRANGER}','S','s@x.test','admin')`)).rejects.toThrow(/permission denied/)
  expect(await as(LEADER, `update staff set role='admin' where user_id='${LEADER}' returning 1`)).toEqual([])
  expect(await as(LEADER, `delete from staff returning 1`)).toEqual([])
})
test('check-ins set the first visit, ignore a second scan and promote after four visits', async () => {
  const scan = (n: number) => as(LEADER, `insert into checkins(service_id,person_id) values ('20000000-0000-0000-0000-00000000000${n}','${P}') on conflict do nothing`)
  await scan(1); await scan(1)
  const row = async () => (await as<{ d: string; status: string; n: number }>(LEADER, `select first_visit::text d,status,(select count(*)::int from checkins) n from people where id='${P}'`))[0]
  expect(await row()).toEqual({ d: '2026-11-08', status: 'visitor', n: 1 })
  await as(LEADER, `delete from checkins`); expect(await row()).toEqual({ d: null, status: 'visitor', n: 0 }); await scan(1)
  await scan(2); await scan(3); await scan(4)
  expect(await row()).toEqual({ d: '2026-11-08', status: 'regular', n: 4 })
})
test('a leader can add a person with a phone number', async () => {
  expect((await as(LEADER, `insert into people(first_name,last_name,phone) values ('Phone','Test','082 555 0111') returning id`)).length).toBe(1)
  await db.exec(`delete from people where last_name='Test' and first_name='Phone'`)
})
test('notes are signed by the account that wrote them', async () => {
  expect(await as(LEADER, `insert into notes(person_id,body,author_id,author_name) values ('${P}','Called','${ADMIN}','Ada Admin') returning author_name,author_id`)).toEqual([{ author_name: 'Leo Leader', author_id: LEADER }])
})
test('the headcount never goes below zero', async () => {
  const f = (d: number) => as<{ adjust_extra: number }>(LEADER, `select adjust_extra('20000000-0000-0000-0000-000000000005',${d})`)
  expect((await f(2))[0].adjust_extra).toBe(2); expect((await f(-9))[0].adjust_extra).toBe(0)
})
test('only an admin deletes a person, and past totals stay the same', async () => {
  await expect(as(LEADER, `delete from people`)).rejects.toThrow(/permission denied/)
  await expect(as(LEADER, `select delete_person('${P}')`)).rejects.toThrow(/Only an admin/)
  await as(ADMIN, `select delete_person('${P}')`)
  expect(await as(ADMIN, `select (select count(*)::int from people) p,(select count(*)::int from checkins) c,(select count(*)::int from notes) n,(select sum(extra_count)::int from services) e,(select count(*)::int from deletion_log) l`)).toEqual([{ p: 0, c: 0, n: 0, e: 4, l: 1 }])
})
test('the last admin cannot be removed or demoted', async () => {
  await expect(as(ADMIN, `delete from staff where user_id='${ADMIN}'`)).rejects.toThrow(/at least one admin/)
  await expect(as(ADMIN, `update staff set role='leader' where user_id='${ADMIN}'`)).rejects.toThrow(/at least one admin/)
})

test('the public welcome form can only add a visitor to a service that is open today', async () => {
  const send = async (who: string | null, args: string) => (await as<{ r: string }>(who, `select register_visitor(${args}) r`))[0].r
  const lerato = "'Lerato','New','082 555 0101',true,'18-29'"
  expect(await send(null, lerato)).toBe('closed')
  await db.exec(`insert into services(id,name,service_date) values ('20000000-0000-0000-0000-0000000000aa','Today',(now() at time zone 'Africa/Johannesburg')::date)`)
  expect(await send(null, "'Lerato','New','082 555 0101',false")).toBe('invalid')
  expect(await send(null, "'Kid','New','082 555 0101',true,'child'")).toBe('invalid')
  expect(await send(null, "'Lerato','New','12',true")).toBe('invalid')
  expect(await send(null, lerato)).toBe('ok')
  // The same phone written another way is the same person, and a shared phone can bring a child.
  expect(await send(null, "'lerato ','New','+27825550101',true")).toBe('ok')
  expect(await send(null, "'Kid','New','082 555 0101',true,'child','Lerato New'")).toBe('ok')
  const here = () => as(LEADER, `select first_name,status,p.first_visit=s.service_date first from people p join checkins c on c.person_id=p.id join services s on s.id=c.service_id where s.name='Today' order by 1`)
  expect(await here()).toEqual([{ first_name: 'Kid', status: 'visitor', first: true }, { first_name: 'Lerato', status: 'visitor', first: true }])
  // A member who scans gets the same answer but is not counted twice.
  await db.exec(`insert into people(first_name,last_name,phone,status) values ('Mem','Ber','0825550199','member')`)
  expect(await send(null, "'Mem','Ber','0825550199',true")).toBe('ok'); expect((await here()).length).toBe(2)
  await expect(as(null, 'select * from people')).rejects.toThrow(/permission denied/)
})
