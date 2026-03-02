import { Command } from 'commander';
import http from 'node:http';
import { URL } from 'node:url';
import { setAuthToken, clearAuthToken, getApiUrl } from '../lib/config.js';

const SUPABASE_URL = 'https://gflvvytymdmrbjpmymhb.supabase.co';

export const authCommand = new Command('auth')
  .description('Manage authentication');

authCommand
  .command('login')
  .description('Log in via browser (Google OAuth)')
  .action(async () => {
    const chalk = (await import('chalk')).default;
    const open = (await import('open')).default;
    const ora = (await import('ora')).default;

    const spinner = ora('Waiting for browser authentication...').start();

    try {
      const token = await new Promise<string>((resolve, reject) => {
        const server = http.createServer((req, res) => {
          if (!req.url) {
            res.writeHead(400);
            res.end('Bad request');
            return;
          }

          const url = new URL(req.url, `http://localhost`);

          if (url.pathname === '/callback') {
            // Supabase redirects with token in hash fragment, which is not
            // sent to the server. Serve a page that reads the hash and
            // sends the token to us via a query param redirect.
            res.writeHead(200, { 'Content-Type': 'text/html' });
            res.end(`
              <!DOCTYPE html>
              <html>
              <head><title>AudienceMeter CLI - Login</title></head>
              <body>
                <p>Processing authentication...</p>
                <script>
                  const hash = window.location.hash.substring(1);
                  const params = new URLSearchParams(hash);
                  const accessToken = params.get('access_token');
                  if (accessToken) {
                    window.location.href = '/token?access_token=' + encodeURIComponent(accessToken);
                  } else {
                    document.body.innerHTML = '<p>Authentication failed. No access token found. You can close this tab.</p>';
                  }
                </script>
              </body>
              </html>
            `);
            return;
          }

          if (url.pathname === '/token') {
            const accessToken = url.searchParams.get('access_token');
            if (accessToken) {
              res.writeHead(200, { 'Content-Type': 'text/html' });
              res.end(`
                <!DOCTYPE html>
                <html>
                <head><title>AudienceMeter CLI - Login</title></head>
                <body>
                  <h2>Logged in successfully!</h2>
                  <p>You can close this tab and return to the terminal.</p>
                </body>
                </html>
              `);
              resolve(accessToken);
              server.close();
            } else {
              res.writeHead(400, { 'Content-Type': 'text/html' });
              res.end('<p>Missing access token. Please try again.</p>');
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

          spinner.text = `Opening browser for authentication (port ${port})...`;
          open(authUrl).catch(() => {
            spinner.info(`Open this URL in your browser:\n${authUrl}`);
          });
        });

        // Timeout after 120 seconds
        setTimeout(() => {
          server.close();
          reject(new Error('Authentication timed out after 120 seconds'));
        }, 120_000);
      });

      setAuthToken(token);
      spinner.succeed(chalk.green('Logged in successfully!'));
      console.log(
        chalk.dim('Token stored. You can now use AudienceMeter CLI commands.')
      );
    } catch (error) {
      spinner.fail(
        chalk.red(
          `Login failed: ${error instanceof Error ? error.message : 'Unknown error'}`
        )
      );
      process.exit(1);
    }
  });

authCommand
  .command('logout')
  .description('Log out and clear stored credentials')
  .action(async () => {
    const chalk = (await import('chalk')).default;
    clearAuthToken();
    console.log(chalk.green('Logged out successfully.'));
  });

authCommand
  .command('whoami')
  .description('Show current authenticated user')
  .action(async () => {
    const chalk = (await import('chalk')).default;

    try {
      const { getAuthToken } = await import('../lib/config.js');
      const token = getAuthToken();
      const apiUrl = getApiUrl();

      // Decode JWT payload to get user info
      const payload = JSON.parse(
        Buffer.from(token.split('.')[1], 'base64').toString()
      );

      console.log(`Email: ${chalk.bold(payload.email || 'unknown')}`);
      console.log(`User ID: ${chalk.dim(payload.sub || 'unknown')}`);
      console.log(`API URL: ${chalk.dim(apiUrl)}`);
    } catch (error) {
      if (
        error instanceof Error &&
        error.message.includes('Not authenticated')
      ) {
        console.log(chalk.yellow('Not logged in. Run: audiencemeter auth login'));
      } else {
        console.error(
          chalk.red(
            `Error: ${error instanceof Error ? error.message : 'Unknown error'}`
          )
        );
      }
    }
  });

authCommand
  .command('token')
  .description('Print the current stored auth token')
  .action(async () => {
    const chalk = (await import('chalk')).default;

    try {
      const { getAuthToken } = await import('../lib/config.js');
      const token = getAuthToken();
      console.log(token);
    } catch (error) {
      if (
        error instanceof Error &&
        error.message.includes('Not authenticated')
      ) {
        console.log(chalk.yellow('Not logged in. Run: audiencemeter auth login'));
      } else {
        console.error(
          chalk.red(
            `Error: ${error instanceof Error ? error.message : 'Unknown error'}`
          )
        );
      }
    }
  });
