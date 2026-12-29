// ============================================
// LifeOS — Connect Notion and Microsoft To Do
// ============================================

import { useState, useEffect } from 'react';
import { useSettingsStore } from '../stores/settingsStore';
import { useNotionConnectionStore } from '../stores/notionConnectionStore';
import { useTaskStore } from '../stores/taskStore';
import { RefreshCw } from 'lucide-react';
import Field from './ui/Field';
import Modal from './ui/Modal';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  defaultTab?: 'notion' | 'microsoft';
}

export default function IntegrationsModal({ isOpen, onClose, defaultTab = 'notion' }: Props) {
  const [activeTab, setActiveTab] = useState<'notion' | 'microsoft'>(defaultTab);

  // Notion Settings
  const notionApiKey = useSettingsStore((s) => s.notionApiKey) || '';
  const notionServerKey = useNotionConnectionStore((s) => s.serverKey);
  const notionTasksDatabaseId = useSettingsStore((s) => s.notionTasksDatabaseId) || '';
  const setIntegrationKey = useSettingsStore((s) => s.setIntegrationKey);

  // Microsoft Settings
  const microsoftAccessToken = useSettingsStore((s) => s.microsoftAccessToken) || '';
  const microsoftTodoListId = useSettingsStore((s) => s.microsoftTodoListId) || '';

  // Task store sync
  const syncFromNotion = useTaskStore((s) => s.syncFromNotion);
  const syncFromMicrosoftTodo = useTaskStore((s) => s.syncFromMicrosoftTodo);

  // Local form inputs
  const [notionTokenInput, setNotionTokenInput] = useState(notionApiKey);
  const [notionDbInput, setNotionDbInput] = useState(notionTasksDatabaseId);
  const [msTokenInput, setMsTokenInput] = useState(microsoftAccessToken);
  const [msListInput, setMsListInput] = useState(microsoftTodoListId);

  // Status & Feedback
  const [syncing, setSyncing] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    if (isOpen) {
      setNotionTokenInput(notionApiKey);
      setNotionDbInput(notionTasksDatabaseId);
      setMsTokenInput(microsoftAccessToken);
      setMsListInput(microsoftTodoListId);
      setStatusMessage(null);
    }
  }, [isOpen, notionApiKey, notionTasksDatabaseId, microsoftAccessToken, microsoftTodoListId]);

  const handleSaveNotion = async () => {
    setStatusMessage(null);
    setIntegrationKey('notionApiKey', notionTokenInput.trim());
    setIntegrationKey('notionTasksDatabaseId', notionDbInput.trim());
    setStatusMessage({ type: 'success', text: 'Notion is saved.' });
  };

  const handleSyncNotion = async () => {
    setStatusMessage(null);
    setSyncing(true);
    // Auto-save any edited values first
    setIntegrationKey('notionApiKey', notionTokenInput.trim());
    setIntegrationKey('notionTasksDatabaseId', notionDbInput.trim());
    try {
      const res = await syncFromNotion();
      setStatusMessage({
        type: 'success',
        text: `Sync complete: ${res.imported} added, ${res.updated} updated.`,
      });
    } catch (err: any) {
      setStatusMessage({
        type: 'error',
        text: err.message || 'Notion sync failed. Check your API key and database ID.',
      });
    } finally {
      setSyncing(false);
    }
  };

  const handleSaveMicrosoft = async () => {
    setStatusMessage(null);
    setIntegrationKey('microsoftAccessToken', msTokenInput.trim());
    setIntegrationKey('microsoftTodoListId', msListInput.trim());
    setStatusMessage({ type: 'success', text: 'Microsoft To Do is saved.' });
  };

  const handleSyncMicrosoft = async () => {
    setStatusMessage(null);
    setSyncing(true);
    // Auto-save any edited values first
    setIntegrationKey('microsoftAccessToken', msTokenInput.trim());
    setIntegrationKey('microsoftTodoListId', msListInput.trim());
    try {
      const res = await syncFromMicrosoftTodo();
      setStatusMessage({
        type: 'success',
        text: `Sync complete: ${res.imported} added, ${res.updated} updated.`,
      });
    } catch (err: any) {
      setStatusMessage({
        type: 'error',
        text: err.message || 'Microsoft To Do sync failed. Verify your access token.',
      });
    } finally {
      setSyncing(false);
    }
  };

  const isNotionConnected = Boolean((notionApiKey || notionServerKey) && notionTasksDatabaseId);
  const isMicrosoftConnected = Boolean(microsoftAccessToken);

  const connected = activeTab === 'notion' ? isNotionConnected : isMicrosoftConnected;
  const show = (tab: typeof activeTab) => {
    setActiveTab(tab);
    setStatusMessage(null);
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Connect apps"
      subtitle="Bring in tasks from Notion and Microsoft To Do."
      footer={
        activeTab === 'notion' ? (
          <>
            <button type="button" onClick={handleSaveNotion} className="btn btn-secondary">Save</button>
            <button type="button" onClick={handleSyncNotion} disabled={syncing || (!notionTokenInput && !notionServerKey) || !notionDbInput} className="btn btn-primary"><RefreshCw size={14} className={syncing ? 'animate-spin' : ''} /> {syncing ? 'Syncing' : 'Save and sync'}</button>
          </>
        ) : (
          <>
            <button type="button" onClick={handleSaveMicrosoft} className="btn btn-secondary">Save</button>
            <button type="button" onClick={handleSyncMicrosoft} disabled={syncing || !msTokenInput} className="btn btn-primary"><RefreshCw size={14} className={syncing ? 'animate-spin' : ''} /> {syncing ? 'Syncing' : 'Save and sync'}</button>
          </>
        )
      }
    >
      <div className="flex flex-col gap-4">
        <div className="segmented" role="group" aria-label="App">
          <button type="button" className="flex-1" aria-pressed={activeTab === 'notion'} onClick={() => show('notion')}>Notion</button>
          <button type="button" className="flex-1" aria-pressed={activeTab === 'microsoft'} onClick={() => show('microsoft')}>Microsoft To Do</button>
        </div>
        <p role={statusMessage?.type === 'error' ? 'alert' : 'status'} className="text-[13.5px]" style={{ color: statusMessage?.type === 'error' ? 'var(--coral-ink)' : statusMessage || connected ? 'var(--green-ink)' : 'var(--ink-3)' }}>
          {statusMessage?.text ?? (connected ? 'Connected' : 'Not connected')}
        </p>
        {activeTab === 'notion' ? (
          <>
            <Field label="Integration secret" htmlFor="apps-notion-key">
              <input id="apps-notion-key" type="password" autoComplete="off" value={notionTokenInput} onChange={(e) => setNotionTokenInput(e.target.value)} className="input" />
              <p className="field-note">
                {notionServerKey && !notionTokenInput ? 'Connected with the key kept on the server. Leave this empty to keep using it.' : <>Create one at <a className="underline underline-offset-2" href="https://www.notion.so/my-integrations" target="_blank" rel="noreferrer">notion.so/my-integrations</a>.</>}
              </p>
            </Field>
            <Field label="Tasks database ID" htmlFor="apps-notion-db">
              <input id="apps-notion-db" type="text" value={notionDbInput} onChange={(e) => setNotionDbInput(e.target.value)} className="input" />
              <p className="field-note">It is in the address of your database. In Notion, open the database menu, choose "Connect to" and pick your integration.</p>
            </Field>
          </>
        ) : (
          <>
            <Field label="Access token" htmlFor="apps-ms-key">
              <input id="apps-ms-key" type="password" autoComplete="off" value={msTokenInput} onChange={(e) => setMsTokenInput(e.target.value)} className="input" />
              <p className="field-note">Get one from <a className="underline underline-offset-2" href="https://developer.microsoft.com/graph/graph-explorer" target="_blank" rel="noreferrer">Microsoft Graph Explorer</a>.</p>
            </Field>
            <Field label="List ID (optional)" htmlFor="apps-ms-list">
              <input id="apps-ms-list" type="text" placeholder="Empty means your default list" value={msListInput} onChange={(e) => setMsListInput(e.target.value)} className="input" />
            </Field>
          </>
        )}
      </div>
    </Modal>
  );
}
