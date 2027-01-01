import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, it } from 'vitest';
import { achievementDefinitions } from '../data/seed';
import * as map from './dbMapper';

const read = (path: string) => readFileSync(resolve(process.cwd(), path), 'utf8').replace(/\r\n/g, '\n');
const migrationsDir = '../supabase/migrations';
const migrations = readdirSync(resolve(process.cwd(), migrationsDir)).sort().map((f) => read(`${migrationsDir}/${f}`)).join('\n');
const schema = read('supabase_schema.sql');

function columns(sql: string, table: string): string[] {
  const body = sql.match(new RegExp(`CREATE TABLE IF NOT EXISTS (?:public\\.)?${table} \\(\\n([\\s\\S]*?)\\n\\);`))?.[1] ?? '';
  const created = [...body.matchAll(/^\s+([a-z_]+) /gm)].map((m) => m[1]);
  const added = [...sql.matchAll(new RegExp(`ALTER TABLE (?:public\\.)?${table}\\s+ADD COLUMN IF NOT EXISTS ([a-z_]+)`, 'g'))].map((m) => m[1]);
  return [...created, ...added];
}

// What each store writes. The first group comes from the mapper itself.
const row = (toDB: (item: never, userId: string) => object) => Object.keys(toDB({} as never, 'u1'));
const written: Record<string, string[]> = {
  tasks: row(map.mapTaskToDB),
  habits: row(map.mapHabitToDB),
  habit_logs: row(map.mapHabitLogToDB),
  pomodoro_sessions: row(map.mapPomodoroToDB),
  prayer_logs: row(map.mapPrayerLogToDB),
  projects: row(map.mapProjectToDB),
  notes: row(map.mapNoteToDB),
  calendar_events: row(map.mapCalendarEventToDB),
  journal_entries: row(map.mapJournalToDB),
  goals: row(map.mapGoalToDB),
  transactions: ['id', 'user_id', 'type', 'amount', 'category', 'description', 'date', 'created_at'],
  bad_habits: ['id', 'user_id', 'name', 'color', 'created_at'],
  bad_habit_logs: ['id', 'user_id', 'habit_id', 'date', 'occurred'],
  screentime_logs: ['id', 'user_id', 'hours', 'category', 'date'],
  users: ['id', 'name', 'email', 'level', 'xp', 'total_xp', 'created_at', 'plan', 'stripe_customer_id', 'stripe_subscription_id', 'plan_expires_at'],
};

it.each(Object.entries(written))('has every column the app sends to %s', (table, sent) => {
  expect(columns(schema, table)).toEqual(expect.arrayContaining(sent));
  expect(columns(migrations, table)).toEqual(expect.arrayContaining(sent));
});

it('knows every achievement the app can unlock', () => {
  for (const { id } of achievementDefinitions) {
    expect(schema).toContain(`('${id}',`);
    expect(migrations).toContain(`('${id}',`);
  }
});

it('keeps the schema off the website', () => {
  expect(readdirSync(resolve(process.cwd(), 'public')).filter((f) => f.endsWith('.sql'))).toEqual([]);
});
