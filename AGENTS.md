# AGENTS.md

## Scope
- Keep this file tight. Prefer repo-specific facts that are easy to miss over generic TypeScript or MCP advice.
- Existing higher-priority guidance lives in `CLAUDE.md`. Keep this file aligned with it.

## Repo shape
- This repo is a single-file MCP server. Almost all behavior is in `src/index.ts`.
- `build/` is generated output from `tsc`. Edit `src/index.ts`, then rebuild.
- The server is a thin wrapper over `gh teacher`; it does not persist classroom state locally. GitHub is the source of truth.

## Commands that matter
- Install deps: `npm install`
- Build and typecheck: `npm run build`
- Run server manually: `node build/index.js`
- There is no test, lint, watch, or dev script. Verification is `npm run build` plus, when behavior changed, exercising a tool through an MCP client.

## Runtime prerequisites
- `gh` must be on `PATH`.
- `gh teacher` must be installed and authenticated outside this repo. Tool calls fail without it.
- Running `node build/index.js` by hand looks hung because it starts an MCP stdio server and waits on stdin.

## Architecture and extension points
- Every tool funnels through `runGhTeacher(args, { cwd, verbose })`. If behavior should apply to all commands, it likely belongs there.
- Dedicated tools expose constrained action enums:
  - `classroom50_assignment`
  - `classroom50_roster`
  - `classroom50_autograder`
- `classroom50_audit` and `classroom50_download` are thin wrappers.
- `classroom50_run` is the escape hatch for allowlisted subcommands. If adding support for a new safe `gh teacher` area, check whether extending `ALLOWED_SUBCOMMANDS` is enough before adding a new tool.
- Shared input fields live in `commonOptionsSchema`. Reuse that spread instead of redeclaring `args`, `verbose`, or `cwd`.

## Verified constraints and gotchas
- User-facing tool descriptions, Zod `.describe()` strings, and error messages are in Portuguese. Keep new user-facing strings in Portuguese.
- `args` is forwarded to `gh teacher` without validation. `execFile` avoids shell injection, but any supplied flag still reaches `gh teacher`.
- Command execution limits are hardcoded in `runGhTeacher`: `timeout: 120_000` and `maxBuffer: 10 * 1024 * 1024`.
- `tsconfig.json` enables `strict`, `exactOptionalPropertyTypes`, and `noUncheckedIndexedAccess`. Match the existing optional-property pattern: `cwd?: string | undefined` and conditional object spread like `...(options.cwd ? { cwd: options.cwd } : {})`.
- `package.json` still says `"main": "index.js"`, but the actual built entrypoint is `build/index.js`.
- `src/index.ts` sets the MCP server version to `0.2.0` while `package.json` is `0.1.0`. Do not assume they match; verify before touching release/version metadata.

## Safe verification path
- After edits, run `npm run build`.
- If you changed tool wiring or schemas, verify against a real MCP client if possible; running the stdio server alone does not exercise any tool path.
