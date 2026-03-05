# Changelog

## 0.1.1

### Bug Fixes

- **Fix 500 error on session creation for new CLI users** — The CLI was not creating a User record in the database after login. The web app does this automatically, but the CLI skipped this step, causing a foreign key constraint violation (`Session_userId_fkey`) when creating sessions. All authenticated commands now ensure the user record exists before making API calls. ([#1](https://github.com/AhsanAyaz/audiencemeter-cli/issues/1))

- **Migrate config directory from `audiencemeter-nodejs` to `audiencemeter`** — The `conf` package appended `-nodejs` to the config directory name. Config now lives at `~/.config/audiencemeter/`. Existing credentials are migrated automatically on first run; no re-login required.

### Improvements

- **Auto-refresh tokens on all commands** — All authenticated commands (`create`, `list`, `show`, `delete`, dashboard) now use token auto-refresh, preventing unnecessary session expiry errors.

## 0.1.0

- Initial release
