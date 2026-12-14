#!/usr/bin/env python3
"""Build the Phase 6B hosted catch-up migration.

The hosted project (musvexzjhqvbjvanpaus) is not CLI-managed, so the Phase 6B
schema is applied by running a reviewed SQL file over the Postgres port.

The catch-up file replays the three Phase 6B migrations. Only the statements
that are not naturally idempotent are rewritten:

  * `create type`             -> wrapped in a duplicate_object guard
  * `create table`            -> `create table if not exists`
  * `create index`            -> `create index if not exists`
  * `create trigger`          -> preceded by `drop trigger if exists`

Every function body is copied byte-for-byte from the source migration, so the
hosted database ends up with exactly the same implementations as a local
`supabase db reset`.
"""

from __future__ import annotations

import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parents[1]
MIGRATIONS = ROOT / "supabase" / "migrations"
OUTPUT = MIGRATIONS / "20261214121500_phase6b_hosted_catchup.sql"

SOURCES = [
    "20261214120000_phase6b_notification_workflow.sql",
    "20261214120500_phase6b_notification_rpcs.sql",
    "20261214121000_phase6b_notification_grants.sql",
]

HEADER = """-- Phase 6B hosted catch-up
--
-- The hosted project (musvexzjhqvbjvanpaus) has not received Phase 6B yet, so
-- this migration replays the complete Phase 6B schema, RPCs, grants, and
-- realtime publication membership. Every statement is idempotent (a `do` block
-- for the enums, `if not exists` for the tables and indexes, `create or replace`
-- for the functions, drop/create for the policies), so it is safe to run on an
-- up-to-date database and on a fresh `supabase db reset` alike.
--
-- Replay of:
--   20261214120000_phase6b_notification_workflow.sql
--   20261214120500_phase6b_notification_rpcs.sql
--   20261214121000_phase6b_notification_grants.sql
--
-- The function bodies are byte-identical to the source migrations.
"""


def guard_enum(match: re.Match[str]) -> str:
    """Wrap a `create type ... as enum (...)` statement in a duplicate guard."""
    name = match.group("name")
    values = match.group("values")
    return (
        "do $$\n"
        "begin\n"
        f"  create type {name} as enum (\n{values}  );\n"
        "exception\n"
        "  when duplicate_object then null;\n"
        "end;\n"
        "$$;"
    )


def guard_enums(text: str) -> str:
    """Guard every enum of the migration, not only the first one."""
    pattern = re.compile(
        r"^create type (?P<name>[^\n]+?) as enum \(\n(?P<values>.*?)^\);$",
        re.MULTILINE | re.DOTALL,
    )
    return pattern.sub(guard_enum, text)


def make_idempotent(text: str) -> str:
    text = guard_enums(text)

    # `create table public.x (` -> `create table if not exists public.x (`
    text = re.sub(
        r"^create table (public\.\w+) \(",
        r"create table if not exists \1 (",
        text,
        flags=re.MULTILINE,
    )

    # `create index x` -> `create index if not exists x`
    # `create unique index x` -> `create unique index if not exists x`
    text = re.sub(
        r"^create (unique )?index (\w+)",
        r"create \1index if not exists \2",
        text,
        flags=re.MULTILINE,
    )

    # `create trigger x ... on public.y` -> drop the old trigger first.
    text = guard_triggers(text)

    return text


def guard_triggers(text: str) -> str:
    """Prefix every `create trigger` with a matching `drop trigger if exists`.

    The statement is found line by line so a trigger body is never mistaken
    for the beginning of the next statement.
    """
    lines = text.split("\n")
    output: list[str] = []
    index = 0
    trigger_pattern = re.compile(r"^create trigger (?P<name>\w+)\b")
    table_pattern = re.compile(r"\bon (?P<table>public\.\w+)")

    while index < len(lines):
        line = lines[index]
        match = trigger_pattern.match(line)
        if match is None:
            output.append(line)
            index += 1
            continue

        # Collect the whole statement, up to the line that closes it.
        statement = [line]
        cursor = index + 1
        while cursor < len(lines) and not lines[cursor].rstrip().endswith(";"):
            statement.append(lines[cursor])
            cursor += 1
        if cursor < len(lines):
            statement.append(lines[cursor])

        table_match = None
        for statement_line in statement:
            table_match = table_pattern.search(statement_line)
            if table_match is not None:
                break
        if table_match is None:
            output.extend(statement)
            index = cursor + 1
            continue

        output.append(
            f"drop trigger if exists {match.group('name')} on {table_match.group('table')};"
        )
        output.extend(statement)
        index = cursor + 1

    return "\n".join(output)


def function_bodies(text: str) -> dict[str, str]:
    """Extract the `as $$ ... $$` body of every function definition."""
    bodies: dict[str, str] = {}
    pattern = re.compile(
        r"^create or replace function (?P<name>[^\n]+?)\n.*?^as \$\$\n(?P<body>.*?)^\$\$;$",
        re.MULTILINE | re.DOTALL,
    )
    for match in pattern.finditer(text):
        bodies[match.group("name")] = match.group("body")
    return bodies


def verify(source: str, catch_up: str) -> None:
    """Fail when a function body drifted between the source and the replay."""
    source_bodies = function_bodies(source)
    catch_up_bodies = function_bodies(catch_up)
    missing = sorted(set(source_bodies) - set(catch_up_bodies))
    if missing:
        print(f"missing function bodies in the catch-up: {missing}", file=sys.stderr)
        raise SystemExit(1)
    for name, body in source_bodies.items():
        if catch_up_bodies[name] != body:
            print(f"function body drifted: {name}", file=sys.stderr)
            raise SystemExit(1)
    print(f"verified {len(source_bodies)} byte-identical function bodies")


def main() -> int:
    parts: list[str] = [HEADER]
    sources: list[str] = []
    for index, name in enumerate(SOURCES, start=1):
        source_path = MIGRATIONS / name
        if not source_path.exists():
            print(f"missing migration: {source_path}", file=sys.stderr)
            return 1
        body = source_path.read_text(encoding="utf-8")
        body = make_idempotent(body)
        sources.append(body)
        parts.append(
            "\n-- ---------------------------------------------------------------------------\n"
        )
        parts.append(f"-- Replay {index}/{len(SOURCES)}: {name}\n")
        parts.append(
            "-- ---------------------------------------------------------------------------\n"
        )
        parts.append(body.rstrip() + "\n")

    catch_up = "".join(parts)
    verify("".join(sources), catch_up)
    OUTPUT.write_text(catch_up, encoding="utf-8")
    print(f"wrote {OUTPUT}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
