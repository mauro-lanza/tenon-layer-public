# Service Access

Services are normally already authenticated. Run the one-line check once; if it
passes, use the service without further probing. Report a blocker only after the
check fails. Never print or paste a token.

| Service | Check | Use |
| --- | --- | --- |
| GitHub | `gh auth status` | `gh` CLI (see github-ops skill); CI via `gh pr checks` |
| Google Cloud | `gcloud auth list`, `gcloud config get project` | `gcloud`, ADC for client libraries |
| BigQuery | `bq ls --max_results=1` | `bq query --use_legacy_sql=false --project_id=<project> ...` |

CI status: `gh pr checks` covers non-Actions checks too; `gh run` sees only
Actions. Re-check all checks after every push. Retry a flaky check once and
report it.
