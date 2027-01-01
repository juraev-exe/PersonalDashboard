import React, { useRef, useState, type ReactNode } from 'react';
import { useSettingsStore } from '../stores/settingsStore';
import { useNotionConnectionStore } from '../stores/notionConnectionStore';
import { pomodoroPresets } from '../data/seed';
import { exportAllData, importAllData, clearAllData } from '../services/storage';
import { Bell, CalendarDays, ChevronDown, Download, FileSpreadsheet, MapPin, Moon, Palette, Plug, RefreshCw, Sun, Timer, Trash2, Upload, type LucideIcon } from 'lucide-react';
import type { Tone } from '../components/layout/navConfig';
import PageBanner from '../components/scene/PageBanner';
import CardHead from '../components/ui/CardHead';
import Field from '../components/ui/Field';
import AutomationSettings from '../components/AutomationSettings';
import SampleDataCleanup from '../components/SampleDataCleanup';
import DeviceSync from '../components/DeviceSync';
import { isSupabaseConfigured } from '../services/supabase';
import { isAndroidApp, isInstalledApp } from '../services/platform';
import { saveFile } from '../services/saveFile';
import { useToastStore } from '../stores/toastStore';
import { useDeviceSyncStore } from '../stores/deviceSyncStore';
import { connectGoogleCalendar, disconnectGoogle } from '../services/googleAuth';
import {
  getPermission,
  requestNotificationPermission,
  type NotificationPermissionState,
} from '../services/notifications';

import { toLocalDateKey } from '../utils/activityDates';
import { exportToGoogleSheets } from '../services/googleSheetsService';
import { useTaskStore } from '../stores/taskStore';
import { useHabitStore } from '../stores/habitStore';
import { usePomodoroStore } from '../stores/pomodoroStore';

const say = (message: string, warning = false) =>
  useToastStore.getState().show({ id: `settings-${Date.now()}`, message, warning });
const counted = (n: number) => `${n} ${n === 1 ? 'task' : 'tasks'}`;

export default function SettingsPage() {
  const theme = useSettingsStore((s) => s.theme);
  const selectedPreset = useSettingsStore((s) => s.pomodoroPreset);
  const autoStartBreaks = useSettingsStore((s) => s.autoStartBreaks);
  const autoStartFocus = useSettingsStore((s) => s.autoStartFocus);
  const soundEnabled = useSettingsStore((s) => s.soundEnabled);
  const notificationsEnabled = useSettingsStore((s) => s.notificationsEnabled);
  
  const githubUsername = useSettingsStore((s) => s.githubUsername) ?? 'juraev-exe';
  const githubToken = useSettingsStore((s) => s.githubToken) || '';
  const codeforcesHandle = useSettingsStore((s) => s.codeforcesHandle) ?? 'AbubakrJ';
  const wakatimeApiKey = useSettingsStore((s) => s.wakatimeApiKey) || '';
  const notionApiKey = useSettingsStore((s) => s.notionApiKey) || '';
  const notionServerKey = useNotionConnectionStore((s) => s.serverKey);
  const googleCalendarToken = useSettingsStore((s) => s.googleCalendarToken) || '';
  const googleUserEmail = useSettingsStore((s) => s.googleUserEmail as string | undefined) || '';
  const spotifyPlaylistUrl = useSettingsStore((s) => s.spotifyPlaylistUrl) || '';

  const clearGoogleSession = useSettingsStore((s) => s.clearGoogleSession);


  const setTheme = useSettingsStore((s) => s.setTheme);
  const sidebarAutoHide = useSettingsStore((s) => s.sidebarAutoHide);
  const setSidebarAutoHide = useSettingsStore((s) => s.setSidebarAutoHide);
  const setPreset = useSettingsStore((s) => s.setPomodoroPreset);
  const setAutoStartBreaks = useSettingsStore((s) => s.setAutoStartBreaks);
  const setAutoStartFocus = useSettingsStore((s) => s.setAutoStartFocus);
  const setSoundEnabled = useSettingsStore((s) => s.setSoundEnabled);
  const prayerReminders = useSettingsStore((s) => s.prayerReminders) ?? true;
  const eveningReview = useSettingsStore((s) => s.eveningReview) ?? true;
  const updateSettings = useSettingsStore((s) => s.updateSettings);
  const setNotificationsEnabled = useSettingsStore((s) => s.setNotificationsEnabled);
  const setIntegrationKey = useSettingsStore((s) => s.setIntegrationKey);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const syncFromNotion = useTaskStore((s) => s.syncFromNotion);
  const syncFromMicrosoftTodo = useTaskStore((s) => s.syncFromMicrosoftTodo);
  const [testingNotion, setTestingNotion] = useState(false);
  const [testingMicrosoft, setTestingMicrosoft] = useState(false);

  const handleTestNotion = async () => {
    setTestingNotion(true);
    try {
      const res = await syncFromNotion();
      say(`Notion is connected. ${counted(res.imported)} added, ${res.updated} updated.`);
    } catch (err: any) {
      say(`Notion did not connect: ${err.message}`, true);
    } finally {
      setTestingNotion(false);
    }
  };

  const handleTestMicrosoft = async () => {
    setTestingMicrosoft(true);
    try {
      const res = await syncFromMicrosoftTodo();
      say(`Microsoft To Do is connected. ${counted(res.imported)} added, ${res.updated} updated.`);
    } catch (err: any) {
      say(`Microsoft To Do did not connect: ${err.message}`, true);
    } finally {
      setTestingMicrosoft(false);
    }
  };

  const [exportingSheets, setExportingSheets] = useState(false);
  const [notifPermission, setNotifPermission] = useState<NotificationPermissionState>(() => getPermission());

  // Enabling reminders needs the browser prompt, which must run in this click handler.
  const handleNotificationsToggle = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const wantsOn = e.target.checked;
    if (!wantsOn) {
      setNotificationsEnabled(false);
      return;
    }
    const permission = await requestNotificationPermission();
    setNotifPermission(permission);
    setNotificationsEnabled(permission === 'granted');
  };

  const handleConnectGoogle = async () => {
    if (!isSupabaseConfigured) {
      say('This copy of LifeOS has no server for signing in to Google.', true);
      return;
    }
    const { error } = await connectGoogleCalendar();
    if (error) say("Google didn't connect. Try again.", true);
    // On success, the page redirects to /settings and main.tsx captures the token automatically.
  };

  const handleDisconnectGoogle = () => {
    clearGoogleSession();
    void disconnectGoogle();
  };


  const handleExportToGoogleSheets = async () => {
    if (!googleCalendarToken) {
      say("Google isn't connected. Connect it here first.", true);
      return;
    }
    setExportingSheets(true);
    try {
      const tasks = useTaskStore.getState().tasks;
      const habits = useHabitStore.getState().habits;
      const pomodoros = usePomodoroStore.getState().sessions;

      const { spreadsheetUrl } = await exportToGoogleSheets(googleCalendarToken, {
        tasks,
        habits,
        pomodoros,
      });
      say('Saved to Google Sheets.');
      window.open(spreadsheetUrl, '_blank');
    } catch (e: any) {
      console.error('Could not save to Google Sheets:', e);
      say('Nothing was saved to Google Sheets. Connect Google again, then try once more.', true);
    } finally {
      setExportingSheets(false);
    }
  };

  const handleExport = async () => {
    try {
      await saveFile(`lifeos_backup_${toLocalDateKey(new Date())}.json`, exportAllData(), 'application/json');
    } catch (e) {
      console.error('Could not save the backup:', e);
      say("The backup wasn't saved. Try again.", true);
    }
  };

  const handleImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const jsonString = event.target?.result as string;
      if (jsonString) {
        const success = importAllData(jsonString);
        if (success) {
          window.location.reload();
        } else {
          say("This file isn't a LifeOS backup, so nothing was changed.", true);
        }
      }
    };
    reader.readAsText(file);
  };

  const handleReset = () => {
    const synced = useDeviceSyncStore.getState().code;
    const question = synced
      ? "Delete everything in LifeOS on this device? Your other devices keep their copy. This device stops syncing."
      : "Delete everything in LifeOS? This can't be undone.";
    if (confirm(question)) {
      useDeviceSyncStore.getState().stop();
      clearAllData();
      window.location.reload();
    }
  };

  const store = useSettingsStore();
  const setText = (key: Parameters<typeof setIntegrationKey>[0]) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setIntegrationKey(key, e.target.value);
  const notifyNote =
    notifPermission === 'unsupported'
      ? 'This browser cannot show reminders.'
      : notifPermission === 'denied'
        ? isAndroidApp
          ? 'Blocked. Allow notifications for LifeOS in your phone settings.'
          : 'Blocked. Allow notifications for this site in your browser settings.'
        : notifPermission === 'granted'
          ? isAndroidApp
            ? 'Events remind you 10 minutes ahead, even when LifeOS is closed.'
            : 'Events remind you 10 minutes ahead. Reminders only appear while LifeOS is open.'
          : 'You will be asked for permission when you turn this on.';

  return (
    <div className="animate-fade-in flex flex-col gap-5 max-md:gap-3.5">
      <PageBanner title="Settings" subtitle="Sync, reminders, connected apps and backups." />

      <div className="grid gap-5 items-start max-md:gap-3.5 xl:grid-cols-2">
        <div className="flex flex-col gap-5 min-w-0 max-md:gap-3.5">
          <Section icon={RefreshCw} tone="blue" title="Sync your devices"><DeviceSync /></Section>

          <Section icon={Palette} tone="pink" title="Appearance">
            <Choice label="Theme" options={[{ on: theme === 'light', set: () => setTheme('light'), text: 'Light', icon: Sun }, { on: theme === 'dark', set: () => setTheme('dark'), text: 'Dark', icon: Moon }]} />
            <div className="max-md:hidden">
              <Choice label="Menu" options={[{ on: !sidebarAutoHide, set: () => setSidebarAutoHide(false), text: 'Always visible' }, { on: !!sidebarAutoHide, set: () => setSidebarAutoHide(true), text: 'Hide until hovered' }]} />
            </div>
          </Section>

          <Section icon={Timer} tone="violet" title="Focus timer">
            <div>
              <p className="field-label">Focus and break, in minutes</p>
              <div className="segmented" role="group" aria-label="Focus and break, in minutes">
                {pomodoroPresets.map((preset) => (
                  <button key={preset.label} type="button" className="flex-1" aria-pressed={selectedPreset.label === preset.label} onClick={() => setPreset(preset)}>{preset.focusMinutes} and {preset.breakMinutes}</button>
                ))}
              </div>
            </div>
            <Check label="Start breaks automatically" checked={autoStartBreaks} onChange={(e) => setAutoStartBreaks(e.target.checked)} />
            <Check label="Start focus sessions automatically" checked={autoStartFocus} onChange={(e) => setAutoStartFocus(e.target.checked)} />
          </Section>

          <Section icon={Bell} tone="sun" title="Sounds and reminders">
            <Check label="Play a sound when the timer ends" checked={soundEnabled} onChange={(e) => setSoundEnabled(e.target.checked)} />
            <div>
              <Check label="Reminders" checked={notificationsEnabled} onChange={handleNotificationsToggle} />
              <p className="text-[13px] mt-1 pl-[30px]" style={{ color: notifPermission === 'denied' ? 'var(--coral-ink)' : 'var(--ink-3)' }}>{notifyNote}</p>
            </div>
            <div className="flex flex-col gap-3 pl-[30px]" style={{ opacity: notificationsEnabled ? 1 : 0.5 }}>
              <Check label="When a prayer time begins" checked={prayerReminders} disabled={!notificationsEnabled} onChange={(e) => updateSettings({ prayerReminders: e.target.checked })} />
              <Check label="At 20:00, what is still open today" checked={eveningReview} disabled={!notificationsEnabled} onChange={(e) => updateSettings({ eveningReview: e.target.checked })} />
            </div>
          </Section>
        </div>

        <div className="flex flex-col gap-5 min-w-0 max-md:gap-3.5">
          <Section icon={MapPin} tone="sky" title="Place and prayer times"><AutomationSettings /></Section>

          <Section icon={Plug} tone="violet" title="Connected apps" subtitle="Keys you enter here stay on this device and are never synced">
            <div className="flex flex-col">
              <AppRow name="Google Calendar and Sheets" state={googleCalendarToken ? googleUserEmail || 'Connected' : ''}>
                {googleCalendarToken ? (
                  <div className="flex flex-wrap gap-2.5">
                    <button type="button" onClick={handleExportToGoogleSheets} className="btn btn-secondary btn-sm" disabled={exportingSheets}><FileSpreadsheet size={14} /> {exportingSheets ? 'Saving' : 'Save to Google Sheets'}</button>
                    <button type="button" onClick={handleDisconnectGoogle} className="btn btn-ghost btn-sm">Disconnect</button>
                  </div>
                ) : (
                  <>
                    <p className="text-[13.5px]" style={{ color: 'var(--ink-2)' }}>
                      {isInstalledApp
                        ? 'Google only lets LifeOS connect on the website. Open it in your browser to see your calendar there.'
                        : 'Shows your Google Calendar here and can save your data to Sheets. Google will ask you to allow both.'}
                    </p>
                    {!isInstalledApp && <button type="button" onClick={handleConnectGoogle} className="btn btn-secondary btn-sm self-start"><CalendarDays size={14} /> Connect Google</button>}
                  </>
                )}
              </AppRow>

              <AppRow name="Notion" state={notionApiKey || notionServerKey ? 'Connected' : ''}>
                <Field label="Integration token" htmlFor="settings-notion-key">
                  <input id="settings-notion-key" type="password" autoComplete="off" value={notionApiKey} onChange={setText('notionApiKey')} className="input" />
                  {notionServerKey && !notionApiKey && <p className="field-note">Connected with the key kept on the server. Leave this empty to keep using it.</p>}
                </Field>
                <div className="grid gap-3.5 sm:grid-cols-2">
                  <Field label="Tasks database ID" htmlFor="settings-notion-tasks"><input id="settings-notion-tasks" type="text" value={store.notionTasksDatabaseId || ''} onChange={setText('notionTasksDatabaseId')} className="input" /></Field>
                  <Field label="Habits database ID" htmlFor="settings-notion-habits"><input id="settings-notion-habits" type="text" value={store.notionHabitsDatabaseId || ''} onChange={setText('notionHabitsDatabaseId')} className="input" /></Field>
                  <Field label="Save notes in" htmlFor="settings-notion-parent">
                    <select id="settings-notion-parent" value={store.notionParentType || 'database'} onChange={setText('notionParentType')} className="input">
                      <option value="database">A database</option>
                      <option value="page">A page</option>
                    </select>
                  </Field>
                  <Field label={store.notionParentType === 'page' ? 'Page ID for notes' : 'Database ID for notes'} htmlFor="settings-notion-notes"><input id="settings-notion-notes" type="text" value={store.notionDatabaseId || ''} onChange={setText('notionDatabaseId')} className="input" /></Field>
                </div>
                <p className="field-note mt-0!">Share each database with your Notion integration first. Syncing twice updates the same rows and never doubles them.</p>
                <button type="button" onClick={handleTestNotion} disabled={testingNotion || (!notionApiKey && !notionServerKey)} className="btn btn-secondary btn-sm self-start">{testingNotion ? 'Connecting' : 'Connect and sync Notion'}</button>
              </AppRow>

              <AppRow name="Microsoft To Do" state={store.microsoftAccessToken ? 'Connected' : ''}>
                <Field label="Access token" htmlFor="settings-ms-token">
                  <input id="settings-ms-token" type="password" autoComplete="off" value={store.microsoftAccessToken || ''} onChange={setText('microsoftAccessToken')} className="input" />
                  <p className="field-note">You can get one from Microsoft Graph Explorer or an Azure app registration.</p>
                </Field>
                <Field label="List ID (optional)" htmlFor="settings-ms-list">
                  <input id="settings-ms-list" type="text" placeholder="Empty means your first list" value={store.microsoftTodoListId || ''} onChange={setText('microsoftTodoListId')} className="input" />
                </Field>
                <button type="button" onClick={handleTestMicrosoft} disabled={testingMicrosoft || !store.microsoftAccessToken} className="btn btn-secondary btn-sm self-start">{testingMicrosoft ? 'Connecting' : 'Connect and sync Microsoft To Do'}</button>
              </AppRow>

              <AppRow name="GitHub, Codeforces and WakaTime" state={[githubUsername && 'GitHub', codeforcesHandle && 'Codeforces', wakatimeApiKey && 'WakaTime'].filter(Boolean).join(', ')}>
                <div className="grid gap-3.5 sm:grid-cols-2">
                  <Field label="GitHub username" htmlFor="settings-github"><input id="settings-github" type="text" autoComplete="off" value={githubUsername} onChange={setText('githubUsername')} className="input" /></Field>
                  <Field label="Codeforces username" htmlFor="settings-codeforces"><input id="settings-codeforces" type="text" autoComplete="off" value={codeforcesHandle} onChange={setText('codeforcesHandle')} className="input" /></Field>
                  <Field label="GitHub token (optional)" htmlFor="settings-github-token"><input id="settings-github-token" type="password" autoComplete="off" value={githubToken} onChange={setText('githubToken')} className="input" /></Field>
                  <Field label="WakaTime key" htmlFor="settings-wakatime"><input id="settings-wakatime" type="password" autoComplete="off" value={wakatimeApiKey} onChange={setText('wakatimeApiKey')} className="input" /></Field>
                </div>
              </AppRow>

              <AppRow name="Spotify" state={spotifyPlaylistUrl ? 'Playlist added' : ''}>
                <Field label="Playlist link or ID" htmlFor="settings-spotify">
                  <input id="settings-spotify" type="text" placeholder="https://open.spotify.com/playlist/" value={spotifyPlaylistUrl} onChange={setText('spotifyPlaylistUrl')} className="input" />
                  <p className="field-note">Plays on the home page and next to the focus timer.</p>
                </Field>
              </AppRow>
            </div>
          </Section>

          <Section icon={Download} tone="green" title="Backup" subtitle="The file also holds the keys you entered, so keep it private">
            <div className="flex flex-wrap gap-2.5">
              <button type="button" onClick={handleExport} className="btn btn-secondary"><Download size={15} /> Save a backup</button>
              <input type="file" accept=".json" ref={fileInputRef} onChange={handleImport} aria-label="Backup file" hidden />
              <button type="button" onClick={() => fileInputRef.current?.click()} className="btn btn-secondary"><Upload size={15} /> Restore a backup</button>
            </div>
            <SampleDataCleanup />
          </Section>

          <Section icon={Trash2} tone="coral" title="Delete my data" subtitle="Removes everything LifeOS saved on this device, with your settings">
            <button type="button" onClick={handleReset} className="btn btn-danger self-start">Delete all my data</button>
          </Section>
        </div>
      </div>
    </div>
  );
}

function Section({ icon, tone, title, subtitle, children }: { icon: LucideIcon; tone: Tone; title: string; subtitle?: string; children: ReactNode }) {
  return (
    <section className="tendly-card p-5 md:p-6 flex flex-col gap-5 min-w-0" aria-label={title}>
      <CardHead icon={icon} tone={tone} title={title} subtitle={subtitle} />
      {children}
    </section>
  );
}

function Choice({ label, options }: { label: string; options: { on: boolean; set: () => void; text: string; icon?: LucideIcon }[] }) {
  return (
    <div>
      <p className="field-label">{label}</p>
      <div className="segmented" role="group" aria-label={label}>
        {options.map(({ on, set, text, icon: Icon }) => <button key={text} type="button" className="flex-1" aria-pressed={on} onClick={set}>{Icon && <Icon size={15} />} {text}</button>)}
      </div>
    </div>
  );
}

function Check({ label, ...input }: { label: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="flex items-center gap-2.5 text-[14px] text-foreground cursor-pointer">
      <input type="checkbox" className="size-5! shrink-0 cursor-pointer" style={{ accentColor: 'var(--primary)' }} {...input} />
      {label}
    </label>
  );
}

/** One app, closed until it is needed, so its fields do not fill the page. */
function AppRow({ name, state, children }: { name: string; state: string; children: ReactNode }) {
  return (
    <details className="app-row">
      <summary>
        <span className="flex-1 min-w-0">
          <span className="block text-[14.5px] font-medium text-foreground">{name}</span>
          <span className="block truncate text-[13px]" style={{ color: state ? 'var(--green-ink)' : 'var(--ink-3)' }}>{state || 'Not connected'}</span>
        </span>
        <ChevronDown size={18} className="shrink-0 text-muted-foreground" />
      </summary>
      <div className="flex flex-col gap-4 pt-1 pb-5">{children}</div>
    </details>
  );
}
