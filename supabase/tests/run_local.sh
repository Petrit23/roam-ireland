#!/usr/bin/env bash
# Build a throwaway database, apply migrations + seeds, run the test suite.
# Needs a local Postgres 15+ with PostGIS (sudo -u postgres psql).
set -euo pipefail
cd "$(dirname "$0")/.."
DB=roam_test
PSQL=(sudo -u postgres psql -X -q -v ON_ERROR_STOP=1)
"${PSQL[@]}" -d postgres -c "drop database if exists $DB" -c "create database $DB"
"${PSQL[@]}" -d $DB < tests/bootstrap_local.sql
for m in migrations/*.sql; do
  case "$m" in *storage.sql) echo "skip $m (Supabase-only)"; continue;; esac
  echo "apply $m"; "${PSQL[@]}" -d $DB < "$m"
done
for s in seed/*.sql; do echo "seed $s"; "${PSQL[@]}" -d $DB < "$s"; done
echo "run tests"
"${PSQL[@]}" -d $DB < tests/game_rules.test.sql
