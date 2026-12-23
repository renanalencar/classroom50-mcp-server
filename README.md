# classroom50-mcp

An [MCP](https://modelcontextprotocol.io) server (stdio) that exposes Classroom 50's [`gh teacher`](https://github.com/foundation50/gh-teacher) as tools for agents: assignments, roster, autograder, audit, and submission download.

The server stores nothing locally. The source of truth is the `<org>/classroom50` repository on GitHub.

Tool descriptions and server error messages are in Portuguese.

## Prerequisites

- Node.js
- [GitHub CLI](https://cli.github.com) (`gh`) on your `PATH`
- The `gh teacher` extension, authenticated:

```sh
gh extension install foundation50/gh-teacher
gh teacher login
gh teacher whoami
```

## Installation

```sh
npm install
npm run build
```

## MCP client configuration

Claude Code:

```sh
claude mcp add classroom50 -- node /absolute/path/to/classroom50-mcp-server/build/index.js
```

Other clients (JSON):

```json
{
  "mcpServers": {
    "classroom50": {
      "command": "node",
      "args": ["/absolute/path/to/classroom50-mcp-server/build/index.js"]
    }
  }
}
```

## Tools

| Tool | Purpose | Actions |
|---|---|---|
| `classroom50_help` | Help for any command or subcommand | |
| `classroom50_assignment` | Manages `assignments.json` | `add`, `enable-autograder`, `feedback-pr`, `list`, `lock`, `remove`, `rename`, `reuse`, `submission-mode`, `test` |
| `classroom50_roster` | Manages `roster.csv` | `add`, `cancel-invite`, `import`, `invite`, `list`, `remove`, `sync`, `update` |
| `classroom50_autograder` | Classroom default autograder | `list`, `remove`, `set-default`, `show` |
| `classroom50_audit` | Audits the organization's member permissions (read-only) | |
| `classroom50_download` | Clones the submission repositories for an assignment | |
| `classroom50_run` | Runs an allowlisted subcommand | `assignment`, `audit`, `autograder`, `classroom`, `download`, `group`, `member`, `roster`, `staff`, `team`, `whoami` |

### Common parameters

These apply to every tool except `classroom50_help`.

| Parameter | Type | Description |
|---|---|---|
| `args` | `string[]` | Arguments and flags passed to `gh teacher` |
| `verbose` | `boolean` | Adds `-v` |
| `cwd` | `string` | Working directory for the command |

### Examples

List the assignments of a classroom (`classroom50_assignment`):

```json
{ "action": "list", "args": ["cs50-fall-2026", "cs-principles", "--json"] }
```

Download submissions (`classroom50_download`):

```json
{ "args": ["cs50-fall-2026", "cs-principles", "hello", "-d", "submissions"], "cwd": "/home/you/classes" }
```

## Security and limits

- Commands run with the credentials of your `gh` session.
- Several actions change or remove data on GitHub (`remove`, `rename`, `lock`, `sync`, among others). The server asks for no confirmation, so review the calls in your MCP client.
- `args` is not validated. `execFile` (no shell) prevents shell injection, but every flag reaches `gh teacher`.
- `init`, `invite`, `login`, `logout`, `remove`, `rotate-service-token`, and `teardown` are not in the `classroom50_run` allowlist.
- Each command has a 120 s timeout and a 10 MB output limit. Downloading a large class can exceed the timeout. With `-d <dir>`, running it again skips existing clones (the default folder name is timestamped).

## Development

All code is in `src/index.ts`. `build/` is generated. There are no tests or lint; verify with `npm run build` and a call from an MCP client.
