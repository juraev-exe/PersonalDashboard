import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import handler from '../../api/notion';
import microsoft from '../../api/microsoft';
import { createNotionKeyMiddleware } from '../../notionDevServer';

const KEY = 'server-key';
const OWNER = 'owner-id';

describe('Notion proxy on Vercel', () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    vi.stubEnv('NOTION_API_KEY', KEY);
    vi.stubEnv('NOTION_DATABASE_ID', 'db');
    vi.stubEnv('NOTION_OWNER_USER_ID', OWNER);
    vi.stubEnv('SUPABASE_URL', 'https://auth.test');
    vi.stubEnv('SUPABASE_ANON_KEY', 'anon');
    fetchMock.mockReset();
    // The session token stands for the account it belongs to; anything else is rejected.
    fetchMock.mockImplementation(async (url: string, init: RequestInit) => {
      if (!url.startsWith('https://auth.test')) return new Response('{"ok":true}', { status: 200 });
      const token = (init.headers as Record<string, string>).Authorization.replace('Bearer ', '');
      return token.startsWith('valid:')
        ? new Response(JSON.stringify({ id: token.slice(6) }), { status: 200 })
        : new Response('{}', { status: 401 });
    });
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  async function call(path: string, headers: Record<string, string> = {}, method = 'POST') {
    const out: { status: number; body: any; headers: Record<string, string> } = { status: 0, body: null, headers: {} };
    const res: any = {
      setHeader: (name: string, value: string) => void (out.headers[name.toLowerCase()] = value),
      status: (code: number) => ((out.status = code), res),
      json: (body: unknown) => ((out.body = body), res),
      end: () => res,
    };
    await handler({ url: `/api/notion${path}`, method, headers, body: {} } as any, res);
    const notion = fetchMock.mock.calls.filter(([url]) => url.startsWith('https://api.notion.com'));
    return { ...out, notion };
  }

  it('uses the server key for the owner', async () => {
    const r = await call('/pages', { 'x-lifeos-notion': 'server', 'x-lifeos-session': `valid:${OWNER}` });
    expect(r.status).toBe(200);
    expect(r.notion[0][1].headers.Authorization).toBe(`Bearer ${KEY}`);
  });

  it.each([
    ['a visitor without a session', {}],
    ['another signed-in account', { 'x-lifeos-session': 'valid:someone-else' }],
    ['a forged or expired session', { 'x-lifeos-session': 'forged' }],
  ])('refuses %s', async (_who, headers) => {
    const r = await call('/pages', { 'x-lifeos-notion': 'server', ...headers });
    expect(r.status).toBe(403);
    expect(r.notion).toHaveLength(0);
    expect((await call('/connection', headers, 'GET')).body).toEqual({ connected: false });
  });

  it('refuses everyone while no owner is set, or when sign-in cannot be checked', async () => {
    const headers = { 'x-lifeos-notion': 'server', 'x-lifeos-session': `valid:${OWNER}` };
    vi.stubEnv('NOTION_OWNER_USER_ID', '');
    expect((await call('/pages', headers)).status).toBe(403);
    vi.stubEnv('NOTION_OWNER_USER_ID', OWNER);
    fetchMock.mockRejectedValue(new Error('offline'));
    expect((await call('/pages', headers)).status).toBe(403);
  });

  it('never uses the server key unasked, and passes a personal key on unchanged', async () => {
    expect((await call('/pages', { 'x-lifeos-session': `valid:${OWNER}` })).status).toBe(400);
    const r = await call('/pages', { authorization: 'Bearer personal', 'x-lifeos-notion': 'server' });
    expect(r.notion[0][1].headers.Authorization).toBe('Bearer personal');
  });

  it('reports the connection to the owner without the key, and hides the option from other sites', async () => {
    const r = await call('/connection', { 'x-lifeos-session': `valid:${OWNER}`, authorization: `Bearer ${KEY}` }, 'GET');
    expect(r.body).toEqual({ connected: true, databaseId: 'db', sameKey: true });
    expect(JSON.stringify(r)).not.toContain(KEY);
    expect(r.headers['access-control-allow-headers'].toLowerCase()).not.toContain('x-lifeos');
  });

  it('is the same file in both deploy folders', () => {
    const read = (path: string) => readFileSync(path, 'utf8').replace(/\r\n/g, '\n');
    expect(read('api/notion.ts')).toBe(read('../api/notion.ts'));
    expect(read('api/microsoft.ts')).toBe(read('../api/microsoft.ts'));
  });

  it.each([['Notion', handler, '/api/notion/pages'], ['Microsoft', microsoft, '/api/microsoft/me']])(
    'stops a flood of %s requests from one address for a minute',
    async (_name, proxy, url) => {
      const now = vi.spyOn(Date, 'now').mockReturnValue(1_000_000);
      const ask = async (address: string) => {
        const out = { status: 0, wait: '' };
        const res: any = {
          setHeader: (name: string, value: string) => { if (name === 'Retry-After') out.wait = value; },
          status: (code: number) => ((out.status = code), res),
          json: () => res,
        };
        await proxy({ url, method: 'GET', headers: { authorization: 'Bearer personal', 'x-real-ip': address } } as any, res);
        return out;
      };
      for (let i = 0; i < 300; i++) expect((await ask('10.0.0.1')).status).toBe(200);
      const sent = fetchMock.mock.calls.length;
      expect(await ask('10.0.0.1')).toEqual({ status: 429, wait: '60' });
      expect(fetchMock.mock.calls).toHaveLength(sent);
      expect((await ask('10.0.0.2')).status).toBe(200);

      now.mockReturnValue(1_060_000);
      expect((await ask('10.0.0.1')).status).toBe(200);
      now.mockRestore();
    }
  );
});

describe('Notion key on the local server', () => {
  function run(url: string, headers: Record<string, string>, remoteAddress = '127.0.0.1', env: Record<string, string> = { NOTION_API_KEY: KEY }) {
    const req: any = { url, headers: { ...headers }, socket: { remoteAddress } };
    let body = '';
    const next = vi.fn();
    createNotionKeyMiddleware(env)(req, { setHeader: () => {}, end: (text: string) => (body = text) } as any, next);
    return { headers: req.headers, body: body ? JSON.parse(body) : null, passedOn: next.mock.calls.length === 1 };
  }
  const asked = { 'x-lifeos-notion': 'server' };

  it('adds the key for this computer and keeps our own headers away from Notion', () => {
    const r = run('/api/notion/pages', { ...asked, 'x-lifeos-session': 'token' });
    expect(r.passedOn).toBe(true);
    expect(r.headers).toEqual({ authorization: `Bearer ${KEY}` });
  });

  it('does not add it for other devices, unasked requests or other paths', () => {
    expect(run('/api/notion/pages', asked, '192.168.1.20').headers.authorization).toBeUndefined();
    expect(run('/api/notion/pages', {}).headers.authorization).toBeUndefined();
    expect(run('/api/microsoft/me', asked).headers.authorization).toBeUndefined();
    expect(run('/api/notion/connection', asked, '192.168.1.20').body).toEqual({ connected: false });
  });

  it('still reads the old setting names, and says when there is no key', () => {
    const old = { VITE_NOTION_API_KEY: KEY, VITE_NOTION_DATABASE_ID: 'db' };
    expect(run('/api/notion/connection', asked, '::1', old).body).toEqual({ connected: true, databaseId: 'db', sameKey: false });
    expect(run('/api/notion/connection', asked, '::1', {}).body).toEqual({ connected: false });
  });
});
