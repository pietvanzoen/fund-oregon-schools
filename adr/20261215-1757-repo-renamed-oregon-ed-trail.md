# The repository is called oregon-ed-trail; the plugin keeps its name

Status: accepted (2026-12-15, PR #467)

## Context
The site became Oregon Ed Trail in November ([20261124-0049-site-name-oregon-ed-trail.md](20261124-0049-site-name-oregon-ed-trail.md)),
but the repository kept the name fund-oregon-schools so links and clones would keep working. GitHub redirects web
links, git and the REST API from a renamed repository's old name, so renaming costs one pass over the files that
name it. The redirect does not cover a github.io project-site URL (the site uses its own domain) or anything that
looks the repository up by name outside GitHub, such as scheduled Claude sessions.

## Decision
The repository is pietvanzoen/oregon-ed-trail. Links, `gh api` paths and clone commands use the new name. The
Claude Code plugin and marketplace keep the name `fund-oregon-schools` (folder `.claude/plugins/fund-oregon-schools/`,
skill IDs `fund-oregon-schools:fos-*`). The `stored_at` URLs already in `sources/_manifest.jsonl` keep the old name
(rule 1) and rely on the redirect; new recordings get the new name.

## Options weighed
- **Rename the repository, keep the plugin name** (chosen): the repository matches the site; scheduled tasks and
  sessions that follow skill paths keep finding them. Cost: the plugin name no longer matches.
- **Rename the repository and the plugin**: everything matches, but every skill path changes at once and every
  scheduled task prompt must be replaced in the same step, or runs won't find their skills.
- **Keep the old name**: no work, but the repository name keeps the advocacy-sounding phrase the site dropped.

## Revisit when
The plugin is reorganized for another reason, or the scheduled tasks are rewritten anyway. Never create a new
repository named fund-oregon-schools: that ends every redirect from the old name.
