# AudienceMeter CLI

**Speaker feedback, beautifully managed** -- from your terminal.

A full-featured terminal UI for [AudienceMeter](https://audiencemeter.pro) that lets you create, manage, and analyze speaker feedback sessions without leaving the command line.

<!-- ![AudienceMeter Dashboard](screenshots/dashboard.png) -->

## Install

```bash
npm install -g audiencemeter
```

Or run directly with npx:

```bash
npx audiencemeter
```

Requires Node.js 20+.

## Quick Start

```bash
# Log in with your AudienceMeter account
audiencemeter auth login

# Create a feedback session
audiencemeter create

# List your sessions
audiencemeter list

# View session details
audiencemeter show <pin>
```

## Interactive Dashboard

Run `audiencemeter` with no arguments to launch a full-screen TUI dashboard:

<!-- ![Dashboard TUI](screenshots/tui.png) -->

```
$ audiencemeter
```

Navigate with **Tab** or number keys **1-4** between views:

| Tab | View |
|-----|------|
| 1 | Dashboard -- overview stats |
| 2 | Sessions -- browse and drill into sessions |
| 3 | Create -- create a new session |
| 4 | Auth -- account info |

Press **q** or **Ctrl+C** to exit.

## Commands

### `auth login`

Opens your browser for Google OAuth login. Stores the token locally.

```bash
audiencemeter auth login
```

### `auth logout`

Clears stored credentials.

```bash
audiencemeter auth logout
```

### `auth whoami`

Shows your email, user ID, and API endpoint.

```bash
audiencemeter auth whoami
```

### `create`

Create a new feedback session. Interactive by default -- walks you through template selection, project name, session name, and duration.

```bash
# Interactive
audiencemeter create

# Non-interactive
audiencemeter create --template talk --project "DevFest 2026" --name "My Talk" --duration 45
```

**Templates:** `talk` (45 min), `workshop` (120 min), `lightning` (10 min), `panel` (60 min)

**Options:**
| Flag | Description |
|------|-------------|
| `--template <type>` | Session template (talk, workshop, lightning, panel) |
| `--project <name>` | Project name (creates if new) |
| `--name <name>` | Session name |
| `--date <iso>` | Session date (defaults to now) |
| `--duration <min>` | Duration in minutes |
| `--json` | Output raw JSON |

### `list` (alias: `ls`)

List your feedback sessions. In a TTY, launches an interactive full-screen list with keyboard navigation.

<!-- ![Session List](screenshots/list.png) -->

```bash
# Interactive list (TTY)
audiencemeter list

# Static table (non-TTY / piped)
audiencemeter list | cat

# JSON output
audiencemeter list --json
```

**Options:**
| Flag | Description |
|------|-------------|
| `--project <name>` | Filter by project |
| `--limit <n>` | Max sessions (default: 20) |
| `--json` | Output raw JSON |

In the interactive list, use **arrow keys** or **j/k** to navigate and **Enter** to view session details. Press **Esc** or **q** to go back.

### `show`

View detailed session info with metrics, reaction timeline, and AI analysis.

<!-- ![Session Detail](screenshots/show.png) -->

```bash
# By PIN
audiencemeter show F-PFU

# By UUID
audiencemeter show 550e8400-e29b-41d4-a716-446655440000

# JSON output
audiencemeter show F-PFU --json
```

**Options:**
| Flag | Description |
|------|-------------|
| `--json` | Output raw JSON |

### `delete` (alias: `rm`)

Delete a session. Asks for confirmation unless `--force` is passed.

```bash
audiencemeter delete <session-id>
audiencemeter delete <session-id> --force
```

## JSON Mode

Every command that produces output supports `--json` for scripting and piping:

```bash
# Get session data as JSON
audiencemeter show F-PFU --json | jq '.metrics'

# List sessions as JSON array
audiencemeter list --json | jq '.[].pin'
```

## Configuration

Auth tokens are stored locally via [conf](https://github.com/sindresorhus/conf). Config location follows OS conventions:

- **Linux:** `~/.config/audiencemeter-cli-nodejs/config.json`
- **macOS:** `~/Library/Preferences/audiencemeter-cli-nodejs/config.json`
- **Windows:** `%APPDATA%/audiencemeter-cli-nodejs/config.json`

## Links

- [AudienceMeter](https://audiencemeter.pro) -- Web app
- [app.audiencemeter.pro](https://app.audiencemeter.pro) -- Speaker dashboard

## License

MIT
