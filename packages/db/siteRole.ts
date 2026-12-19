import { escapeIdentifier, escapeLiteral } from 'pg'

/**
 * The SQL that gives the role of `url` what the site needs, and no more: to read and write rows,
 * so that code running in the site can't change tables, read the server's files or run its programs.
 * It creates the role or updates its password, and follows new tables when run after each migration.
 */
export function siteRoleSql(url: string) {
  const { username, password } = new URL(url)
  if (!username || !password) throw new Error('SITE_DATABASE_URL needs a user and a password')
  const name = decodeURIComponent(username)
  const role = escapeIdentifier(name)
  const literal = escapeLiteral(name)
  return `
    do $site$ begin
      if ${literal} = current_user then
        raise exception 'SITE_DATABASE_URL names the role that migrates: give the site its own';
      end if;
      if not exists (select from pg_roles where rolname = ${literal}) then
        create role ${role};
      end if;
    end $site$;
    alter role ${role} with login nosuperuser nocreatedb nocreaterole noreplication nobypassrls
      password ${escapeLiteral(decodeURIComponent(password))};
    grant usage on schema public to ${role};
    grant select, insert, update, delete on all tables in schema public to ${role};
    grant usage on all sequences in schema public to ${role};
  `
}
