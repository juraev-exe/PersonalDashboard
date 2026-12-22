import type { IncomingMessage, ServerResponse } from 'node:http';
import { loadEnv, type Plugin } from 'vite';

type Env = Record<string, string | undefined>;

const LOOPBACK = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1']);

/**
 * The local counterpart of api/notion.ts: adds the Notion key to requests on their way to Notion,
 * so the browser never holds it. Only this computer may use it, even if the server is opened to
 * the network with --host.
 */
export function createNotionKeyMiddleware(env: Env) {
  // The VITE_ names are where the key used to live. Vite no longer exposes them, see envPrefix.
  const key = (env.NOTION_API_KEY || env.VITE_NOTION_API_KEY || '').trim();
  const databaseId = (env.NOTION_DATABASE_ID || env.VITE_NOTION_DATABASE_ID || '').trim();

  return (req: IncomingMessage, res: ServerResponse, next: () => void) => {
    const path = (req.url || '').split('?')[0];
    if (!path.startsWith('/api/notion/')) return next();
    // Other websites cannot send this header without a permission check that they would fail.
    const asked = req.headers['x-lifeos-notion'] === 'server';
    const allowed = Boolean(key) && asked && LOOPBACK.has(req.socket.remoteAddress || '');

    if (path === '/api/notion/connection') {
      res.setHeader('Content-Type', 'application/json');
      res.setHeader('Cache-Control', 'no-store');
      res.end(
        JSON.stringify(
          allowed
            ? { connected: true, databaseId, sameKey: req.headers.authorization === `Bearer ${key}` }
            : { connected: false }
        )
      );
      return;
    }

    if (allowed && !req.headers.authorization) req.headers.authorization = `Bearer ${key}`;
    // A sign-in token is for our own server, never for Notion.
    delete req.headers['x-lifeos-session'];
    delete req.headers['x-lifeos-notion'];
    next();
  };
}

export function notionDevServer(): Plugin {
  let env: Env = {};
  return {
    name: 'lifeos-notion-key',
    configResolved(config) {
      if (config.envDir) env = loadEnv(config.mode, config.envDir, '');
    },
    configureServer(server) {
      server.middlewares.use(createNotionKeyMiddleware(env));
    },
    configurePreviewServer(server) {
      server.middlewares.use(createNotionKeyMiddleware(env));
    },
  };
}
