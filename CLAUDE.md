# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

- Install deps: `npm install`
- Build: `npm run build` (runs `tsc`, emits `build/index.js`, `.d.ts`, and source maps into `build/`)
- Run the server: `node build/index.js` (stdio MCP transport; it waits for a client on stdin, so it looks hung when run by hand)
- No test, lint, or dev/watch scripts exist. Verify changes by building and, if needed, exercising a tool through an MCP client.

The server shells out to the `gh` CLI, so `gh` must be on PATH with the `gh teacher` extension installed for any tool call to work. The extension is not in this repo.

## Architecture

The whole server is `src/index.ts`. It is a thin MCP wrapper around `gh teacher`, which manages a Classroom 50 setup (GitHub org repo `<org>/classroom50/<classroom>/` holding `assignments.json` and `roster.csv`). Nothing is stored locally: the source of truth is GitHub, and the tools only drive `gh teacher` against it.

- **One choke point.** Every tool calls `runGhTeacher(args, { cwd, verbose })`. It prepends `teacher` (and `-v` when `verbose`), runs `gh` through `execFile` (no shell), and returns the combined stdout/stderr as MCP text content. Failures come back as `isError: true` with the command and details, not as thrown exceptions.
- **Tool surface.** Five dedicated tools (`classroom50_assignment`, `_roster`, `_autograder`, `_audit`, `_download`) plus `classroom50_help` and a generic `classroom50_run`. The dedicated tools constrain `action` with a zod enum (`ASSIGNMENT_ACTIONS`, `ROSTER_ACTIONS`, `AUTOGRADER_ACTIONS`) that mirrors the `gh teacher` subcommands. `classroom50_run` accepts any subcommand in `ALLOWED_SUBCOMMANDS`.
- **Shared schema.** `commonOptionsSchema` supplies `args` (extra flags, passed through unvalidated), `verbose`, and `cwd` (a local clone of the classroom repo). Spread it into any new tool's schema rather than redeclaring the fields.
- **Language.** Tool descriptions, zod `.describe()` strings, and error messages are in Portuguese. Keep new user-facing text in Portuguese to match.

## Gotchas

- `tsconfig.json` sets `exactOptionalPropertyTypes` and `noUncheckedIndexedAccess`. That is why `RunOptions` fields are typed `T | undefined` and `cwd` is spread in conditionally (`...(options.cwd ? { cwd } : {})`) instead of passed as `cwd: undefined`. Follow the same pattern for new optional values.
- `args` is forwarded to `gh teacher` as-is. `execFile` prevents shell injection, but any flag a caller supplies reaches `gh` unchecked.
- `package.json` says `"main": "index.js"`, but the build output is `build/index.js`. The `build/` path is the one that runs.
- The `McpServer` is constructed with version `0.2.0`, while `package.json` says `0.1.0`.
- `build/` is generated output. Edit `src/index.ts` and rebuild.
