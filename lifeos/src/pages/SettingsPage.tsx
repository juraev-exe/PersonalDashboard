import React, { useRef, useState } from 'react';
import { useSettingsStore } from '../stores/settingsStore';
import { useNotionConnectionStore } from '../stores/notionConnectionStore';
import { pomodoroPresets } from '../data/seed';
import { exportAllData, importAllData, clearAllData } from '../services/storage';
import { Settings, Sun, Moon, Bell, Volume2, Download, Upload, Trash2, ShieldAlert, Plug, GitBranch, Code, CalendarDays, FileSpreadsheet, CheckCircle, RefreshCw, Pin, LayoutDashboard, Zap } from 'lucide-react';

import AutomationSettings from '../components/AutomationSettings';
import SampleDataCleanup from '../components/SampleDataCleanup';
import DeviceSync from '../components/DeviceSync';
import { supabase } from '../services/supabase';
import { isAndroidApp, isInstalledApp, isWindowsApp } from '../services/platform';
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

import { motion, useReducedMotion } from 'framer-motion';

const say = (message: string, warning = false) =>
  useToastStore.getState().show({ id: `settings-${Date.now()}`, message, warning });
const counted = (n: number) => `${n} ${n === 1 ? 'task' : 'tasks'}`;

const container = { hidden: {}, show: { transition: { staggerChildren: 0.05 } } };
const item = { hidden: { opacity: 0, y: 10 }, show: { opacity: 1, y: 0, transition: { duration: 0.3 } } };

export default function SettingsPage() {
  const shouldReduceMotion = useReducedMotion();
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
    if (!supabase) {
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

  return (
    <motion.div
      variants={container}
      initial={shouldReduceMotion ? false : 'hidden'}
      animate="show"
      className="motion-reduce:transition-none"
      style={{ display: 'flex', flexDirection: 'column', gap: 24, maxWidth: 800 }}
    >
      {/* Header bar */}
      <motion.div variants={item}>
        <h1 className="font-display" style={{ fontSize: 28, fontWeight: 600, marginBottom: 4, letterSpacing: '-0.03em', color: 'var(--color-text-primary)' }}>Settings</h1>
        <p style={{ fontSize: 13.5, color: 'var(--color-text-muted)' }}>Sync, reminders, connected apps and backups.</p>
      </motion.div>

      {/* Main Form */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
        
        <motion.div variants={item} className="tendly-card" style={{ padding: '24px' }}>
          <h2 style={{ fontSize: 14, fontWeight: 600, marginBottom: 12, display: 'flex', alignItems: 'center', gap: 8, color: 'var(--color-text-primary)' }}>
            <RefreshCw size={16} /> Sync your devices
          </h2>
          <DeviceSync />
        </motion.div>

        {/* Section 1: Appearance */}
        <motion.div variants={item} className="tendly-card" style={{ padding: '24px' }}>
          <h2 style={{ fontSize: 14, fontWeight: 600, marginBottom: 16, display: 'flex', alignItems: 'center', gap: 8, color: 'var(--color-text-primary)' }}>
            <Sun size={16} /> Appearance
          </h2>
          <div style={{ marginBottom: 16 }}>
            <label style={{ display: 'block', fontSize: 12, fontWeight: 500, color: 'var(--color-text-muted)', marginBottom: 8 }}>
              Theme
            </label>
            <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
              <button
                type="button"
                onClick={() => setTheme('dark')}
                className={`btn ${theme === 'dark' ? 'btn-primary' : 'btn-secondary'}`}
                style={{ flex: '1 1 160px', gap: 8 }}
              >
                <Moon size={14} /> Dark
              </button>
              <button
                type="button"
                onClick={() => setTheme('light')}
                className={`btn ${theme === 'light' ? 'btn-primary' : 'btn-secondary'}`}
                style={{ flex: '1 1 160px', gap: 8 }}
              >
                <Sun size={14} /> Light
              </button>
            </div>
          </div>

          <div>
            <label style={{ display: 'block', fontSize: 12, fontWeight: 500, color: 'var(--color-text-muted)', marginBottom: 8 }}>
              Sidebar
            </label>
            <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
              <button
                type="button"
                onClick={() => setSidebarAutoHide(false)}
                className={`btn ${!sidebarAutoHide ? 'btn-primary' : 'btn-secondary'}`}
                style={{ flex: '1 1 180px', gap: 8 }}
              >
                <Pin size={14} /> Always visible
              </button>
              <button
                type="button"
                onClick={() => setSidebarAutoHide(true)}
                className={`btn ${sidebarAutoHide ? 'btn-primary' : 'btn-secondary'}`}
                style={{ flex: '1 1 180px', gap: 8 }}
              >
                <LayoutDashboard size={14} /> Hide until hovered
              </button>
            </div>
          </div>
        </motion.div>

        {/* Section 2: Integrations */}
        <motion.div variants={item} className="tendly-card" style={{ padding: '24px' }}>
          <h2 style={{ fontSize: 14, fontWeight: 600, marginBottom: 16, display: 'flex', alignItems: 'center', gap: 8, color: 'var(--color-text-primary)' }}>
            <Plug size={16} /> Connected apps
          </h2>
          <p style={{ fontSize: 12, color: 'var(--color-text-muted)', marginBottom: 20 }}>
            Keys you enter here stay on this device and are never synced.
          </p>
          
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {/* GitHub & Codeforces Activity Profiles */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12 }}>
              <div>
                <label htmlFor="settings-page-field-3" style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, fontWeight: 500, color: 'var(--color-text-secondary)', marginBottom: 6 }}>
                  <GitBranch size={14} /> GitHub username
                </label>
                <input id="settings-page-field-3"
                  type="text"
                  placeholder="juraev-exe"
                  value={githubUsername}
                  onChange={(e) => setIntegrationKey('githubUsername', e.target.value)}
                  className="input"
                />
              </div>
              <div>
                <label htmlFor="settings-page-field-4" style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, fontWeight: 500, color: 'var(--color-text-secondary)', marginBottom: 6 }}>
                  <Code size={14} /> Codeforces username
                </label>
                <input id="settings-page-field-4"
                  type="text"
                  placeholder="AbubakrJ"
                  value={codeforcesHandle}
                  onChange={(e) => setIntegrationKey('codeforcesHandle', e.target.value)}
                  className="input"
                />
              </div>
            </div>

            {/* GitHub */}
            <div>
              <label htmlFor="settings-page-field-5" style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, fontWeight: 500, color: 'var(--color-text-secondary)', marginBottom: 6 }}>
                <GitBranch size={14} /> GitHub access token (optional)
              </label>
              <input id="settings-page-field-5"
                type="password"
                placeholder="ghp_..."
                value={githubToken}
                onChange={(e) => setIntegrationKey('githubToken', e.target.value)}
                className="input"
              />
            </div>
            
            {/* WakaTime */}
            <div>
              <label htmlFor="settings-page-field-6" style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, fontWeight: 500, color: 'var(--color-text-secondary)', marginBottom: 6 }}>
                <Code size={14} /> WakaTime API key
              </label>
              <input id="settings-page-field-6"
                type="password"
                placeholder="waka_..."
                value={wakatimeApiKey}
                onChange={(e) => setIntegrationKey('wakatimeApiKey', e.target.value)}
                className="input"
              />
            </div>
            
            {/* Notion */}
            <div>
              <label htmlFor="settings-page-field-7" style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, fontWeight: 500, color: 'var(--color-text-secondary)', marginBottom: 6 }}>
                <div style={{ width: 14, height: 14, display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 'bold', fontSize: 12 }}>N</div> 
                Notion integration token
              </label>
              <input id="settings-page-field-7"
                type="password"
                placeholder="secret_..."
                value={notionApiKey}
                onChange={(e) => setIntegrationKey('notionApiKey', e.target.value)}
                className="input"
              />
              {notionServerKey && !notionApiKey && (
                <p style={{ fontSize: 12, color: 'var(--color-text-muted)', marginTop: 6 }}>
                  Connected with the key kept on the server. Leave this empty to keep using it.
                </p>
              )}
              
              <div style={{ display: 'grid', gridTemplateColumns: '150px 1fr', gap: 12, marginTop: 12 }}>
                <div>
                  <label htmlFor="settings-page-field-8" style={{ display: 'block', fontSize: 12, fontWeight: 500, color: 'var(--color-text-muted)', marginBottom: 6 }}>Save notes to</label>
                  <select id="settings-page-field-8"
                    value={useSettingsStore((s) => s.notionParentType) || 'database'}
                    onChange={(e) => setIntegrationKey('notionParentType', e.target.value)}
                    className="input"
                  >
                    <option value="database">Database</option>
                    <option value="page">Page</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="settings-page-field-9" style={{ display: 'block', fontSize: 12, fontWeight: 500, color: 'var(--color-text-muted)', marginBottom: 6 }}>
                    Default {useSettingsStore((s) => s.notionParentType) === 'page' ? 'Page ID' : 'Database ID'}
                  </label>
                  <input id="settings-page-field-9"
                    type="text"
                    placeholder={useSettingsStore((s) => s.notionParentType) === 'page' ? 'e.g. 4b29...' : 'e.g. 8f10...'}
                    value={useSettingsStore((s) => s.notionDatabaseId) || ''}
                    onChange={(e) => setIntegrationKey('notionDatabaseId', e.target.value)}
                    className="input"
                  />
                </div>
              </div>

              {/* Databases pulled into Tasks / Habits by the sync buttons on those pages */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginTop: 12 }}>
                <div>
                  <label htmlFor="settings-page-field-10" style={{ display: 'block', fontSize: 12, fontWeight: 500, color: 'var(--color-text-muted)', marginBottom: 6 }}>
                    Tasks database ID
                  </label>
                  <input id="settings-page-field-10"
                    type="text"
                    placeholder="Database synced into Tasks"
                    value={useSettingsStore((s) => s.notionTasksDatabaseId) || ''}
                    onChange={(e) => setIntegrationKey('notionTasksDatabaseId', e.target.value)}
                    className="input"
                  />
                </div>
                <div>
                  <label htmlFor="settings-page-field-11" style={{ display: 'block', fontSize: 12, fontWeight: 500, color: 'var(--color-text-muted)', marginBottom: 6 }}>
                    Habits database ID
                  </label>
                  <input id="settings-page-field-11"
                    type="text"
                    placeholder="Database synced into Habits"
                    value={useSettingsStore((s) => s.notionHabitsDatabaseId) || ''}
                    onChange={(e) => setIntegrationKey('notionHabitsDatabaseId', e.target.value)}
                    className="input"
                  />
                </div>
              </div>
              <p style={{ fontSize: 12, color: 'var(--color-text-muted)', marginTop: 8, lineHeight: 1.5 }}>
                Share each database with your Notion integration, then use “Sync Notion” on the
                Tasks and Habits pages. Rows are matched on their Notion page id, so syncing twice
                updates instead of duplicating.
              </p>
              <div style={{ marginTop: 10 }}>
                <button
                  type="button"
                  onClick={handleTestNotion}
                  disabled={testingNotion || (!notionApiKey && !notionServerKey)}
                  className="btn btn-secondary btn-sm"
                  style={{ gap: 6 }}
                >
                  <CheckCircle size={13} />
                  {testingNotion ? 'Connecting…' : 'Connect and sync Notion'}
                </button>
              </div>
            </div>

            {/* Microsoft To Do */}
            <div>
              <label htmlFor="settings-page-field-12" style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, fontWeight: 500, color: 'var(--color-text-secondary)', marginBottom: 6 }}>
                Microsoft To Do access token
              </label>
              <input id="settings-page-field-12"
                type="password"
                placeholder="Paste your Microsoft Graph access token"
                value={useSettingsStore((s) => s.microsoftAccessToken) || ''}
                onChange={(e) => setIntegrationKey('microsoftAccessToken', e.target.value)}
                className="input"
              />
              <div style={{ marginTop: 12 }}>
                <label htmlFor="settings-page-field-13" style={{ display: 'block', fontSize: 12, fontWeight: 500, color: 'var(--color-text-muted)', marginBottom: 6 }}>
                  To Do List ID (optional, defaults to first list)
                </label>
                <input id="settings-page-field-13"
                  type="text"
                  placeholder="e.g. AAMkAD..."
                  value={useSettingsStore((s) => s.microsoftTodoListId) || ''}
                  onChange={(e) => setIntegrationKey('microsoftTodoListId', e.target.value)}
                  className="input"
                />
              </div>
              <p style={{ fontSize: 12, color: 'var(--color-text-muted)', marginTop: 8, lineHeight: 1.5 }}>
                Generate a token from the Microsoft Graph Explorer or an Azure App Registration.
                Use “Sync Microsoft To Do” on the Tasks page to pull tasks.
              </p>
              <div style={{ marginTop: 10 }}>
                <button
                  type="button"
                  onClick={handleTestMicrosoft}
                  disabled={testingMicrosoft || !useSettingsStore.getState().microsoftAccessToken}
                  className="btn btn-secondary btn-sm"
                  style={{ gap: 6 }}
                >
                  <CheckCircle size={13} />
                  {testingMicrosoft ? 'Connecting…' : 'Connect and sync Microsoft To Do'}
                </button>
              </div>
            </div>

            {/* Spotify */}
            <div>
              <label htmlFor="settings-page-field-14" style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, fontWeight: 500, color: 'var(--color-text-secondary)', marginBottom: 6 }}>
                Spotify playlist link or ID
              </label>
              <input id="settings-page-field-14"
                type="text"
                placeholder="https://open.spotify.com/playlist/... or playlist ID"
                value={spotifyPlaylistUrl}
                onChange={(e) => setIntegrationKey('spotifyPlaylistUrl', e.target.value)}
                className="input"
              />
              <p style={{ fontSize: 12, color: 'var(--color-text-muted)', marginTop: 4 }}>
                Plays on the dashboard and next to the focus timer.
              </p>
            </div>

            {/* Google Services */}
            <div>
              <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, fontWeight: 500, color: 'var(--color-text-secondary)', marginBottom: 10 }}>
                <CalendarDays size={14} /> Google Calendar &amp; Sheets
              </label>

              {googleCalendarToken ? (
                // ── Connected state ──────────────────────────────────────────
                <div style={{
                  padding: '14px 16px',
                  background: 'rgba(63, 185, 80, 0.06)',
                  border: '1px solid rgba(63, 185, 80, 0.25)',
                  borderRadius: 'var(--radius-md)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 12,
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <CheckCircle size={16} style={{ color: 'var(--color-chart-emerald)', flexShrink: 0 }} />
                      <div>
                        <p style={{ fontSize: 13, fontWeight: 600, color: 'var(--color-text-primary)', margin: 0 }}>Google is connected</p>
                        {googleUserEmail && (
                          <p style={{ fontSize: 12, color: 'var(--color-text-muted)', margin: 0 }}>{googleUserEmail}</p>
                        )}
                      </div>
                    </div>
                    <button
                      onClick={handleDisconnectGoogle}
                      className="btn btn-danger btn-sm"
                      style={{ whiteSpace: 'nowrap' }}
                    >
                      Disconnect
                    </button>
                  </div>

                  <button
                    onClick={handleExportToGoogleSheets}
                    className="btn btn-secondary btn-sm"
                    disabled={exportingSheets}
                    style={{ display: 'flex', alignItems: 'center', gap: 8, alignSelf: 'flex-start' }}
                  >
                    <FileSpreadsheet size={14} />
                    {exportingSheets ? 'Saving…' : 'Save to Google Sheets'}
                  </button>
                </div>
              ) : (
                // ── Disconnected state ───────────────────────────────────────
                <div style={{
                  padding: '14px 16px',
                  background: 'var(--color-bg-tertiary)',
                  border: '1px solid var(--color-border)',
                  borderRadius: 'var(--radius-md)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 10,
                }}>
                  <p style={{ fontSize: 12, color: 'var(--color-text-muted)', margin: 0 }}>
                    {isInstalledApp
                      ? 'Google only lets LifeOS connect on the website. Open it in your browser to see your calendar there.'
                      : 'Shows your Google Calendar here and can save your data to Sheets. Google will ask you to allow both.'}
                  </p>
                  {!isInstalledApp && <button
                    onClick={handleConnectGoogle}
                    className="btn btn-secondary"
                    style={{ display: 'flex', alignItems: 'center', gap: 8, alignSelf: 'flex-start' }}
                  >
                    <CalendarDays size={14} />
                    Connect Google
                  </button>}
                </div>
              )}
            </div>

          </div>
        </motion.div>

        {/* Automation */}
        <motion.div variants={item} className="tendly-card" style={{ padding: '24px' }}>
          <h2 style={{ fontSize: 14, fontWeight: 600, marginBottom: 16, display: 'flex', alignItems: 'center', gap: 8, color: 'var(--color-text-primary)' }}>
            <Zap size={16} /> Automation
          </h2>
          <AutomationSettings />
        </motion.div>

        {/* Section 3: Pomodoro defaults */}
        <motion.div variants={item} className="tendly-card" style={{ padding: '24px' }}>
          <h2 style={{ fontSize: 14, fontWeight: 600, marginBottom: 16, display: 'flex', alignItems: 'center', gap: 8, color: 'var(--color-text-primary)' }}>
            <Settings size={16} /> Focus timer
          </h2>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div>
              <label style={{ display: 'block', fontSize: 12, fontWeight: 500, color: 'var(--color-text-secondary)', marginBottom: 8 }}>
                Lengths
              </label>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12 }}>
                {pomodoroPresets.map((preset) => {
                  const isSelected = selectedPreset.label === preset.label;
                  return (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => setPreset(preset)}
                      className={`btn ${isSelected ? 'btn-primary' : 'btn-secondary'}`}
                      style={{
                        padding: '12px',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        gap: 4
                      }}
                    >
                      <span style={{ fontWeight: 600, fontSize: 13 }}>{preset.label}</span>
                      <span style={{ fontSize: 11, opacity: 0.8 }}>
                        Focus {preset.focusMinutes}m / Break {preset.breakMinutes}m
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 16, marginTop: 8 }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 13, color: 'var(--color-text-primary)', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={autoStartBreaks}
                  onChange={(e) => setAutoStartBreaks(e.target.checked)}
                  style={{ width: 20, height: 20, flexShrink: 0, cursor: 'pointer' }}
                />
                Start breaks automatically
              </label>
              <label style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 13, color: 'var(--color-text-primary)', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={autoStartFocus}
                  onChange={(e) => setAutoStartFocus(e.target.checked)}
                  style={{ width: 20, height: 20, flexShrink: 0, cursor: 'pointer' }}
                />
                Start focus sessions automatically
              </label>
            </div>
          </div>
        </motion.div>

        {/* Section 4: Audio & Notifications */}
        <motion.div variants={item} className="tendly-card" style={{ padding: '24px' }}>
          <h2 style={{ fontSize: 14, fontWeight: 600, marginBottom: 16, display: 'flex', alignItems: 'center', gap: 8, color: 'var(--color-text-primary)' }}>
            <Volume2 size={16} /> Sounds and reminders
          </h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 16 }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 13, color: 'var(--color-text-primary)', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={soundEnabled}
                onChange={(e) => setSoundEnabled(e.target.checked)}
                style={{ width: 20, height: 20, flexShrink: 0, cursor: 'pointer' }}
              />
              Play a sound when the timer ends
            </label>
            <div>
              <label style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 13, color: 'var(--color-text-primary)', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={notificationsEnabled}
                  onChange={handleNotificationsToggle}
                  style={{ width: 20, height: 20, flexShrink: 0, cursor: 'pointer' }}
                />
                Reminders
              </label>
              <p style={{ fontSize: 11, color: notifPermission === 'denied' ? 'var(--color-danger)' : 'var(--color-text-muted)', marginTop: 6, lineHeight: 1.5 }}>
                {notifPermission === 'unsupported'
                  ? 'This browser cannot show reminders.'
                  : notifPermission === 'denied'
                    ? isAndroidApp
                      ? 'Blocked. Allow notifications for LifeOS in your phone settings.'
                      : 'Blocked. Allow notifications for this site in your browser settings.'
                    : notifPermission === 'granted'
                      ? isAndroidApp
                        ? 'Events remind you 10 minutes ahead, even when LifeOS is closed.'
                        : 'Events remind you 10 minutes ahead. Reminders only appear while LifeOS is open.'
                      : 'You will be asked for permission when you enable this.'}
              </p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 12, paddingLeft: 24, opacity: notificationsEnabled ? 1 : 0.5 }}>
                {([
                  ['prayerReminders', prayerReminders, 'When a prayer time begins'],
                  ['eveningReview', eveningReview, 'At 20:00, what is still open today'],
                ] as const).map(([key, checked, label]) => (
                  <label key={key} style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 13, color: 'var(--color-text-primary)', cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={checked}
                      disabled={!notificationsEnabled}
                      onChange={(e) => updateSettings({ [key]: e.target.checked })}
                      style={{ width: 20, height: 20, flexShrink: 0, cursor: 'pointer' }}
                    />
                    {label}
                  </label>
                ))}
              </div>
            </div>
          </div>
        </motion.div>

        {/* Section 5: Data management */}
        <motion.div variants={item} className="tendly-card" style={{ padding: '24px' }}>
          <h2 style={{ fontSize: 14, fontWeight: 600, marginBottom: 6, display: 'flex', alignItems: 'center', gap: 8, color: 'var(--color-text-primary)' }}>
            <Download size={16} /> Backup
          </h2>
          <p style={{ fontSize: 12, color: 'var(--color-text-muted)', marginBottom: 20 }}>
            Save everything to a file, or bring it back from one. The file also holds the keys you entered, so keep it private.
          </p>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, marginBottom: 20 }}>
            <button onClick={handleExport} className="btn btn-secondary" style={{ gap: 8 }}>
              <Download size={14} /> Save a backup
            </button>
            
            <input
              type="file"
              accept=".json"
              ref={fileInputRef}
              onChange={handleImport}
              style={{ display: 'none' }}
            />
            <button onClick={() => fileInputRef.current?.click()} className="btn btn-secondary" style={{ gap: 8 }}>
              <Upload size={14} /> Restore a backup
            </button>
          </div>

          <SampleDataCleanup />

          <div style={{ borderTop: '1px solid var(--color-border)', paddingTop: 20 }}>
            <h3 style={{ fontSize: 13, fontWeight: 600, color: 'var(--color-danger)', display: 'flex', alignItems: 'center', gap: 6, marginBottom: 6 }}>
              <ShieldAlert size={14} /> Delete my data
            </h3>
            <p style={{ fontSize: 12, color: 'var(--color-text-muted)', marginBottom: 12 }}>
              Removes everything LifeOS saved on this device, including your settings.
            </p>
            <button onClick={handleReset} className="btn btn-danger btn-sm" style={{ gap: 6 }}>
              <Trash2 size={13} /> Delete all my data
            </button>
          </div>
        </motion.div>

      </div>
    </motion.div>
  );
}
