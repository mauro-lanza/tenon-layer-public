# Layouts by stack

Starting points, not rules. The repo's existing layout wins; use these when
proposing options. Confidence reflects how much history backs each stack.

## Python services and jobs (high)

- Each job or service: `src/`, Dockerfile and `pyproject.toml` side by side.
  `pyproject.toml` is the single source for version, dependencies and dev tooling;
  lockfile committed.
- One shared multi-stage Dockerfile per kind of target.
- Registry or deploy path derived from the folder path, not configured twice.
- Lint, type-check and hook config once at the repo root.
- Config: required values, no defaults, derived values as properties, CLI args
  override env.
- Strong typing (strict checker), typed structures over loose dicts.
- Builds are gated so untouched jobs do not show up as skipped.

## Scripts and tooling (medium)

- Scripts in role folders (`lib/`, `checks/`), no `__init__.py` unless proven
  necessary. Makefile `.PHONY` next to each target. Dev dependencies declared.
- Prefer the simplest Python version the tooling supports.

## Provisioning / Ansible / shell (medium)

- Declared and tracked is clean, for things the tool owns; do not police what it
  doesn't own.
- Anything that is only "place a file" is data, not code.
- Numbered load-order prefixes with no duplicates; shellcheck waivers inline with
  a reason, never global.
- Gate every change; phase large cleanups into batches, each ending green.

## Embedded / hardware (low)

- Treat comments, docs and tests as hypotheses when auditing.
- Handoff plans split into a folder: work doable now versus work needing the
  device, with references and rationale.
- Reference material as submodules; docs reflect reality.

## Docs and meta files (high)

- AGENTS.md holds repo conventions; global style is referenced, not copied.
- Instruction and memory files that grow get a prune pass; settled decisions stay,
  append-only session logs do not.
