import { Command } from 'commander';
import http from 'node:http';
import { URL } from 'node:url';
import * as p from '@clack/prompts';
import { setAuthToken, clearAuthToken, getApiUrl, setRefreshToken } from '../lib/config.js';
import { BRAND, icon } from '../lib/theme.js';
import { renderJsxToString, getTermWidth } from '../lib/render.js';
import { KeyValue } from '../components/KeyValue.js';

const SUPABASE_URL = 'https://gflvvytymdmrbjpmymhb.supabase.co';

export const authCommand = new Command('auth').description(
  'Manage authentication'
);

export const loginCommand = new Command('login')
  .description('Log in via browser (Google OAuth)');

loginCommand.action(async () => {
    p.intro(`${BRAND.name} -- Login`);

    const s = p.spinner();
    s.start('Starting local auth server...');

    try {
      const token = await new Promise<string>((resolve, reject) => {
        const server = http.createServer((req, res) => {
          if (!req.url) {
            res.writeHead(400);
            res.end('Bad request');
            return;
          }

          const url = new URL(req.url, 'http://localhost');

          if (url.pathname === '/callback') {
            res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
            res.end(`<!DOCTYPE html>
<html><head><meta charset="utf-8"><title>${BRAND.name} — Login</title>
<style>body{font-family:system-ui;display:flex;justify-content:center;align-items:center;height:100vh;margin:0;background:#0a0a0a;color:#e5e5e5}
.card{text-align:center;padding:2rem;border-radius:12px;background:#171717;border:1px solid #333}</style></head>
<body><div class="card"><p>Processing authentication...</p></div>
<script>
const h=window.location.hash.substring(1);const p=new URLSearchParams(h);const t=p.get('access_token');const r=p.get('refresh_token');
if(t){let u='/token?access_token='+encodeURIComponent(t);if(r)u+='&refresh_token='+encodeURIComponent(r);window.location.href=u}
else{document.querySelector('.card').innerHTML='<p style="color:#f87171">Authentication failed. No token found.</p><p>You can close this tab.</p>'}
</script></body></html>`);
            return;
          }

          if (url.pathname === '/token') {
            const accessToken = url.searchParams.get('access_token');
            const refreshTokenParam = url.searchParams.get('refresh_token');
            if (accessToken) {
              if (refreshTokenParam) {
                setRefreshToken(refreshTokenParam);
              }
              res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
              res.end(`<!DOCTYPE html>
<html><head><meta charset="utf-8"><title>${BRAND.name} — Logged In</title>
<style>body{font-family:system-ui;display:flex;justify-content:center;align-items:center;height:100vh;margin:0;background:#0a0a0a;color:#e5e5e5}
.card{text-align:center;padding:2rem;border-radius:12px;background:#171717;border:1px solid #333}
.check{font-size:3rem;margin-bottom:1rem}</style></head>
<body><div class="card"><div class="check">&#x2714;</div><h2>Logged in!</h2><p>Return to your terminal.</p></div></body></html>`);
              resolve(accessToken);
              server.close();
            } else {
              res.writeHead(400, { 'Content-Type': 'text/html' });
              res.end('<p>Missing access token.</p>');
            }
            return;
          }

          res.writeHead(404);
          res.end('Not found');
        });

        server.listen(0, () => {
          const address = server.address();
          if (!address || typeof address === 'string') {
            reject(new Error('Failed to start local server'));
            return;
          }

          const port = address.port;
          const redirectUrl = `http://localhost:${port}/callback`;
          const authUrl = `${SUPABASE_URL}/auth/v1/authorize?provider=google&redirect_to=${encodeURIComponent(redirectUrl)}`;

          s.message('Opening browser for authentication...');

          import('open')
            .then((m) => m.default(authUrl))
            .catch(() => {
              s.stop('Could not open browser automatically');
              p.note(authUrl, 'Open this URL manually');
            });
        });

        setTimeout(() => {
          server.close();
          reject(new Error('Authentication timed out after 120 seconds'));
        }, 120_000);
      });

      setAuthToken(token);
      s.stop(`${icon.check} Logged in successfully!`);

      // Show user info
      const payload = JSON.parse(
        Buffer.from(token.split('.')[1]!, 'base64').toString()
      ) as { email?: string };

      if (payload.email) {
        p.log.info(`Signed in as ${payload.email}`);
      }

      p.outro('Token stored. You can now use AudienceMeter CLI commands.');
      process.exit(0);
    } catch (error) {
      s.stop(
        `${icon.cross} Login failed: ${error instanceof Error ? error.message : 'Unknown error'}`
      );
      process.exit(1);
    }
  });

export const logoutCommand = new Command('logout')
  .description('Log out and clear stored credentials')
  .action(async () => {
    clearAuthToken();
    p.log.success(`${icon.check} Logged out successfully.`);
  });

authCommand
  .command('whoami')
  .description('Show current authenticated user')
  .action(async () => {
    try {
      const { getAuthToken } = await import('../lib/config.js');
      const token = getAuthToken();
      const apiUrl = getApiUrl();

      const payload = JSON.parse(
        Buffer.from(token.split('.')[1]!, 'base64').toString()
      ) as { email?: string; sub?: string };

      const output = renderJsxToString(
        getTermWidth(),
        3,
        KeyValue({
          pairs: [
            ['Email', payload.email || 'unknown'],
            ['User ID', payload.sub || 'unknown'],
            ['API URL', apiUrl],
          ],
        })
      );
      console.log(output);
    } catch (error) {
      if (
        error instanceof Error &&
        error.message.includes('Not authenticated')
      ) {
        p.log.warn('Not logged in. Run: audiencemeter login');
      } else {
        p.log.error(
          error instanceof Error ? error.message : 'Unknown error'
        );
      }
    }
  });

authCommand
  .command('token')
  .description('Print the current stored auth token')
  .action(async () => {
    try {
      const { getAuthToken } = await import('../lib/config.js');
      const token = getAuthToken();
      console.log(token);
    } catch (error) {
      if (
        error instanceof Error &&
        error.message.includes('Not authenticated')
      ) {
        p.log.warn('Not logged in. Run: audiencemeter login');
      } else {
        p.log.error(
          error instanceof Error ? error.message : 'Unknown error'
        );
      }
    }
  });

// Register login/logout as subcommands of auth so `auth login` / `auth logout` still works
authCommand.addCommand(loginCommand);
authCommand.addCommand(logoutCommand);
