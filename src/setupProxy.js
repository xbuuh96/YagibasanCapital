const { createProxyMiddleware } = require('http-proxy-middleware');

const DEFAULT_TARGET =
  'https://yagibasan-capital-1tedkw1w5-xbuuh96s-projects.vercel.app';

module.exports = function setupProxy(app) {
  const rawTarget = process.env.LOCAL_API_PROXY_TARGET || DEFAULT_TARGET;
  const target = rawTarget.replace(/\/+$/, '');

  app.use(
    createProxyMiddleware({
      target,
      changeOrigin: true,
      secure: true,
      // http-proxy-middleware v4.2.2 (v3+ API): pathFilter preserves the /api prefix.
      pathFilter: '/api',
      on: {
        error: (_err, _req, res) => {
          if (res && typeof res.writeHead === 'function') {
            if (!res.headersSent) {
              res.writeHead(502, {
                'Content-Type': 'application/json; charset=utf-8',
              });
            }
            if (!res.writableEnded) {
              res.end(
                JSON.stringify({
                  ok: false,
                  reason: 'proxy_error',
                  message:
                    'Lokaler Dev-Proxy konnte das konfigurierte API-Ziel nicht erreichen.',
                })
              );
            }
          } else if (res && typeof res.destroy === 'function') {
            res.destroy();
          }
        },
      },
    })
  );
};
