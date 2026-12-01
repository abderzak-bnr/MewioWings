import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const API_ROUTE_MAP = {
  '/api/auth/login': './api/auth/login.js',
  '/api/auth/logout': './api/auth/logout.js',
  '/api/auth/me': './api/auth/me.js',
  '/api/promos': './api/promos/index.js',
  '/api/promos/validate': './api/promos/validate.js',
  '/api/orders': './api/orders.js',
  '/api/create-order': './api/create-order.js',
  '/api/menu': './api/menu.js',
  '/api/settings': './api/settings.js',
};

function attachVercelShimMiddleware(middlewares, rootDir) {
  middlewares.use(async (req, res, next) => {
    const pathname = (req.url || '/').split('?')[0];

    // Edge-like /admin route protection in local dev/preview
    if (pathname === '/admin' || (pathname.startsWith('/admin/') && pathname !== '/admin/login')) {
      try {
        const mwMod = await import(pathToFileURL(path.join(rootDir, 'middleware.js')).href + `?t=${Date.now()}`);
        const webReq = new Request(`http://${req.headers.host || 'localhost'}${req.url}`, {
          method: req.method || 'GET',
          headers: req.headers,
        });
        const mwRes = await mwMod.default(webReq);
        if (mwRes && mwRes.status >= 300 && mwRes.status < 400) {
          res.statusCode = mwRes.status;
          const loc = mwRes.headers.get('location');
          if (loc) res.setHeader('Location', loc);
          res.end();
          return;
        }
      } catch (err) {
        console.warn('Local middleware shim warning:', err);
      }
      return next();
    }

    const mappedRel = API_ROUTE_MAP[pathname];
    if (!mappedRel) return next();

    // Read body if present
    let rawBody = '';
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      rawBody = await new Promise((resolve) => {
        let data = '';
        req.on('data', (chunk) => {
          data += chunk;
        });
        req.on('end', () => resolve(data));
      });
      if (rawBody) {
        try {
          req.body = JSON.parse(rawBody);
        } catch {
          req.body = rawBody;
        }
      } else {
        req.body = {};
      }
    }

    const wrappedRes = {
      status(code) {
        res.statusCode = code;
        return wrappedRes;
      },
      setHeader(name, val) {
        res.setHeader(name, val);
        return wrappedRes;
      },
      json(payload) {
        if (!res.getHeader('Content-Type')) {
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
        }
        res.end(JSON.stringify(payload));
        return wrappedRes;
      },
      end(chunk) {
        res.end(chunk);
        return wrappedRes;
      },
    };

    try {
      const mod = await import(pathToFileURL(path.join(rootDir, mappedRel)).href + `?t=${Date.now()}`);
      await mod.default(req, wrappedRes);
    } catch (err) {
      console.error('Local API error:', err);
      res.statusCode = 500;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ error: err?.message || 'Internal Server Error' }));
    }
  });
}

function wingoLocalApiPlugin() {
  let rootDir = process.cwd();
  return {
    name: 'wingo-local-api-plugin',
    configResolved(resolved) {
      rootDir = resolved.root || process.cwd();
      const env = loadEnv(resolved.mode, rootDir, '');
      Object.entries(env).forEach(([k, v]) => {
        if (process.env[k] === undefined) {
          process.env[k] = v;
        }
      });
    },
    configureServer(server) {
      attachVercelShimMiddleware(server.middlewares, rootDir);
    },
    configurePreviewServer(server) {
      attachVercelShimMiddleware(server.middlewares, rootDir);
    },
  };
}

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react(), wingoLocalApiPlugin()],
  server: {
    port: 3000,
    open: false,
    host: true,
  },
});
