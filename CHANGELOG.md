# Changelog

## 0.2.0

### Features

- **Privacy mode** — Press `p` in the TUI to toggle privacy mode, which masks session PINs with `*****`. Enabled by default. Persisted in config. Also available via `audiencemeter config privacy [true/false]`.

### Improvements

- Shortcut bar labels shortened to prevent clipping on narrow terminals
- Active toggle state shown with `[privacy on]` indicator in shortcut bar

## 0.1.1

### Bug Fixes

- **Fix 500 error on session creation for new CLI users** — The CLI was not creating a User record in the database after login, causing a foreign key constraint violation when creating sessions. All authenticated commands now ensure the user record exists before making API calls. ([#1](https://github.com/AhsanAyaz/audiencemeter-cli/issues/1))

- **Migrate config directory from `audiencemeter-nodejs` to `audiencemeter`** — Config now lives at `~/.config/audiencemeter/`. Existing credentials are migrated automatically on first run.

### Improvements

- **Auto-refresh tokens on all commands** — All authenticated commands now use token auto-refresh.

## 0.1.0

- Initial release
