import type { VercelRequest, VercelResponse } from '@vercel/node';

/**
 * Notion proxy. This file exists twice, in /api and /lifeos/api. Keep both copies identical.
 *
 * A request can carry a personal key in `Authorization`, which is passed on as it is.
 * Otherwise it can ask for the key in NOTION_API_KEY with `X-LifeOS-Notion: server`. That key
 * opens the owner's workspace, so it is used only for the signed-in accounts listed in
 * NOTION_OWNER_USER_ID. With that list empty, nobody can use it.
 */
async function isOwner(req: VercelRequest): Promise<boolean> {
  const owners = (process.env.NOTION_OWNER_USER_ID || '')
    .split(',')
    .map((id) => id.trim())
    .filter(Boolean);
  const session = req.headers['x-lifeos-session'];
  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const anonKey = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY;
  if (owners.length === 0 || typeof session !== 'string' || !session || !url || !anonKey) return false;

  try {
    // Supabase checks the signature and expiry, and that the account still exists.
    const response = await fetch(`${url.replace(/\/$/, '')}/auth/v1/user`, {
      headers: { apikey: anonKey, Authorization: `Bearer ${session}` },
    });
    if (!response.ok) return false;
    const user = await response.json();
    return typeof user?.id === 'string' && owners.includes(user.id);
  } catch {
    return false;
  }
}

/** Requests a minute from one address. Notion itself allows about 180, so normal use never gets here. */
const LIMIT = 300;
const MINUTE = 60_000;
const callers = new Map<string, { count: number; since: number }>();

/**
 * Seconds until this address may ask again, or 0. Every running copy of this function counts for
 * itself, so this slows a flood down but does not replace a rule in the Vercel Firewall.
 */
function secondsToWait(req: VercelRequest): number {
  const now = Date.now();
  // Set by Vercel, so a caller can't make one up.
  const address = String(req.headers['x-real-ip'] ?? 'unknown');
  const caller = callers.get(address);
  if (!caller || now - caller.since >= MINUTE) {
    if (callers.size >= 5000) callers.clear();
    callers.set(address, { count: 1, since: now });
    return 0;
  }
  caller.count += 1;
  return caller.count > LIMIT ? Math.ceil((caller.since + MINUTE - now) / 1000) : 0;
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  // Set CORS headers. X-LifeOS-* is left out on purpose: other sites must not use the server's key.
  res.setHeader('Access-Control-Allow-Credentials', 'true');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,OPTIONS,PATCH,DELETE,POST,PUT');
  res.setHeader(
    'Access-Control-Allow-Headers',
    'X-CSRF-Token, X-Requested-With, Accept, Accept-Version, Content-Length, Content-MD5, Content-Type, Date, X-Api-Version, Authorization, Notion-Version'
  );

  // Handle preflight OPTIONS request
  if (req.method === 'OPTIONS') {
    res.status(200).end();
    return;
  }

  const wait = secondsToWait(req);
  if (wait > 0) {
    res.setHeader('Retry-After', String(wait));
    return res.status(429).json({ message: `Too many requests. Try again in ${wait} seconds.` });
  }

  const url = req.url || '';
  // Extract the subpath after /api/notion
  // For example, if url is /api/notion/search?query=foo, we want to extract /search?query=foo
  const urlPath = url.split('?')[0];
  const queryStr = url.includes('?') ? '?' + url.split('?')[1] : '';
  
  const subpath = urlPath.replace(/^\/api\/notion/, '');

  if (!subpath || subpath === '/' || subpath === urlPath) {
    return res.status(400).json({ error: `Invalid Notion endpoint path. URL: ${url}` });
  }

  const serverKey = (process.env.NOTION_API_KEY || '').trim();
  let authorization = req.headers['authorization'];

  // Tells the app whether this server can reach Notion for this person. Never returns the key.
  if (subpath === '/connection') {
    res.setHeader('Cache-Control', 'no-store');
    if (!serverKey || !(await isOwner(req))) return res.status(200).json({ connected: false });
    return res.status(200).json({
      connected: true,
      databaseId: (process.env.NOTION_DATABASE_ID || '').trim(),
      sameKey: authorization === `Bearer ${serverKey}`,
    });
  }

  const notionUrl = `https://api.notion.com/v1${subpath}${queryStr}`;

  // Get headers from incoming request
  const notionVersion = req.headers['notion-version'] || '2022-06-28';

  if (!authorization && req.headers['x-lifeos-notion'] === 'server') {
    if (!serverKey || !(await isOwner(req))) {
      return res.status(403).json({ message: 'This account cannot use the Notion key on the server' });
    }
    authorization = `Bearer ${serverKey}`;
  }

  if (!authorization) {
    return res.status(400).json({ error: 'Authorization header is required' });
  }

  try {
    const fetchOptions: RequestInit = {
      method: req.method,
      headers: {
        'Authorization': authorization as string,
        'Notion-Version': notionVersion as string,
        'Content-Type': 'application/json',
      },
    };

    if (req.method !== 'GET' && req.method !== 'HEAD' && req.body) {
      // In Vercel, req.body is already parsed if Content-Type is application/json.
      // So we must stringify it if it is an object.
      fetchOptions.body = typeof req.body === 'string' ? req.body : JSON.stringify(req.body);
    }

    const response = await fetch(notionUrl, fetchOptions);
    
    // Read the response content
    const responseText = await response.text();
    let data;
    try {
      data = JSON.parse(responseText);
    } catch {
      data = responseText;
    }

    // Forward the status code and data
    return res.status(response.status).json(data);
  } catch (error: any) {
    console.error('Notion proxy error:', error);
    return res.status(500).json({ error: error.message || 'Internal Server Error' });
  }
}
