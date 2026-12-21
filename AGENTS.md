# AGENTS.md - WorkAdventure Monorepo

WorkAdventure is a TypeScript monorepo (npm workspaces) for building collaborative virtual worlds.

## Instruction scope

- The closest `AGENTS.md` to a changed file takes precedence.
- Directories without their own `AGENTS.md` inherit this file and the shared guides below.
- Package scripts and `.github/workflows/continuous_integration.yml` are the source of truth when a documented command drifts.
- Run package scripts from that package's directory unless the command explicitly uses `--workspace`.

## Fork maintenance

- Read [FORK.md](FORK.md) before changing a fork-specific integration or synchronizing with upstream.
- Update its inventory when adding, changing, or removing a local adaptation, including relevant validation and status.
- For every upstream synchronization, check whether upstream now covers each local adaptation. Prefer the upstream
  implementation when it preserves the required behavior in the self-hosted edition; remove redundant local code,
  configuration, and tests, migrate existing data if needed, and record the replacement and validation in `FORK.md`.
- Do not retain a patch merely because it was previously marked "preserve", or remove one based on a similar feature
  name alone. Verify behavior, configuration compatibility, and availability in this deployment.

## Production deployment

- Follow [the Eoloa deployment procedure](docs/others/self-hosting/eoloa-deployment.md).
- Prefer `npm run prod:check` and `npm run prod:deploy` over ad hoc Portainer API calls.
- Reuse `~/.config/portainer.env` (owner-only, mode 600) and the Docker credential store; never print or
  commit credentials, or request a new token when the configured credentials still work.
- Deploy a clean, pushed commit. Keep effective stack backups and deployment logs outside the repository.

## Main projects

- `play/AGENTS.md`: Svelte/Phaser frontend, pusher, and Room API server.
- `back/AGENTS.md`: backend API.
- `map-storage/AGENTS.md`: map storage backend.
- `messages/AGENTS.md`: protobuf sources and generated TypeScript.
- `libs/AGENTS.md`: shared `@workadventure/*` libraries.
- `tests/AGENTS.md`: Playwright end-to-end tests.

## Shared guidance

- `docs/agent/dev-setup.md`
- `docs/agent/lint-format.md`
- `docs/agent/testing-vitest.md`
- `docs/agent/typescript-style.md`
- `docs/agent/error-handling.md`
- `docs/agent/svelte.md`
- `docs/agent/i18n.md`
- `docs/agent/common-issues.md`
- `docs/agent/devtools.md`
- `docs/agent/release-notes.md`
- `docs/agent/onboarding.md`

## Release notes

A PR that adds a feature users will notice also adds it, in English, to the "What's new" of the upcoming minor
version: `play/announcements/<version>/en-US.md`. See `docs/agent/release-notes.md`.
