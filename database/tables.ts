/**
 * The tables, for Postgres. They are made by themselves when the first question finds none
 * (connect.ts), so nobody has to set anything up.
 */
export const TABLES = [
  `create table if not exists accounts (
    id integer generated always as identity primary key,
    -- to log in with: small letters, so that Noor and noor are one
    name text not null unique,
    -- the same as the person wrote it
    shown text not null,
    -- only what scrypt makes of it, never the password itself
    password text not null,
    -- in years, on the day of made_at
    age smallint,
    -- what the app saves, as JSON. Nothing from the Safe Corner
    day text,
    -- goes up by one each time, so that two devices never write over each other
    version integer not null default 0,
    made_at timestamptz not null default now(),
    saved_at timestamptz
  )`,
  // For a database from before the age was asked.
  `alter table accounts add column if not exists age smallint`,
  `create table if not exists sessions (
    -- a fingerprint of the secret in the cookie: whoever reads this table can log in nowhere
    token text primary key,
    account integer not null references accounts (id) on delete cascade,
    until timestamptz not null
  )`,
  `create index if not exists sessions_account on sessions (account)`,
  // Who tried how often, so that nobody can guess passwords all day. Forgotten after a day.
  `create table if not exists tries (
    id integer generated always as identity primary key,
    who text not null,
    at timestamptz not null default now()
  )`,
  `create index if not exists tries_who on tries (who, at)`,
]
