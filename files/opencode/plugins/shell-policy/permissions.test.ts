import { expect, test } from "bun:test"
import { readFileSync } from "node:fs"
import { cases } from "./cases"
import { check, simpleCommands } from "./policy"

interface Rule {
  resource: string
  effect: "allow" | "deny" | "ask"
  pattern: RegExp
}

// Same matching as OpenCode V2: `*` is `.*`, `?` is `.`, anchored, dotAll, and a trailing " *" also matches the bare command.
function compile(resource: string): RegExp {
  const trailing = resource.endsWith(" *")
  const body = trailing ? resource.slice(0, -2) : resource
  const source = [...body].map((c) => (c === "*" ? ".*" : c === "?" ? "." : c.replace(/[.+^${}()|[\]\\]/g, "\\$&"))).join("")
  return new RegExp(`^${source}${trailing ? "( .*)?" : ""}$`, "s")
}

const rule = (resource: string, effect: Rule["effect"]): Rule => ({ resource, effect, pattern: compile(resource) })

function templateRules(): Rule[] {
  const source = readFileSync(new URL("../../../../templates/opencode.jsonc.j2", import.meta.url), "utf8")
  const start = source.indexOf('"permissions": [') + '"permissions": '.length
  const block = source.slice(start, source.indexOf("\n  ]", start) + 4)
  const entries: { action: string; resource: string; effect: Rule["effect"] }[] = JSON.parse(block)
  return entries.filter((e) => e.action === "shell").map((e) => rule(e.resource, e.effect))
}

function orchestratorRules(): Rule[] {
  const source = readFileSync(new URL("../../agents/orchestrator.md", import.meta.url), "utf8")
  const frontmatter = source.split("\n---\n")[0]
  const entries = [...frontmatter.matchAll(/^\s*- \{ action: shell, resource: "(.*)", effect: (\w+) \}$/gm)]
  return entries.map((m) => rule(m[1], m[2] as Rule["effect"]))
}

const decide = (rules: Rule[], subcommand: string): Rule["effect"] =>
  rules.findLast((r) => r.pattern.test(subcommand))?.effect ?? "ask"

const subcommands = (command: string) => simpleCommands(command).map((c) => [c.name, ...c.args.map((a) => a.text)].join(" "))

const globDenies = (rules: Rule[], command: string) => subcommands(command).some((s) => decide(rules, s) === "deny")

// The orchestrator's catch-all deny is its allow-list design, so only its explicit rules are compared.
const sets: [string, Rule[]][] = [
  ["template", templateRules()],
  ["orchestrator", orchestratorRules().filter((r) => r.resource !== "*")],
]

test("the permission rules were read", () => {
  expect(sets[0][1].length).toBeGreaterThan(50)
  expect(sets[1][1].length).toBeGreaterThan(20)
})

for (const [label, rules] of sets) {
  for (const [command, expected] of cases) {
    if (expected.length === 0) test(`${label} globs do not deny plugin-allowed ${JSON.stringify(command).slice(0, 70)}`, () => expect(globDenies(rules, command)).toBe(false))
  }
}

const probes = [
  "cat",
  "cat <<'EOF'\nx\nEOF",
  "git log | cat",
  "less",
  "more",
  "bat",
  "tree src",
  "fd",
  "ls-files | ls",
  "sed -i s/a/b/ f",
  "sort -o f x",
  "sort x -ofile",
  "git log --output=f",
  "git diff --output f",
  "git show --output=f",
  "ls -la",
  "ls",
  "cat x",
  "less x",
  "more x",
  "bat x",
  "tree",
  "fd x",
  "find . -name x",
  "cd x",
  "sed -i s/a/b/ f",
  "gh api x -X POST",
  "gh api x --method DELETE",
  "gh api x -XGET",
  "gh api x --method=GET",
  "gh api x -f a=1",
  "gh api x -F a=1",
  "gh api x --field a=1",
  "gh api x --raw-field a=1",
  "gh api x --input f",
  "ps eww",
  "ps e",
  "ps -E",
  "ps -p 1 -e",
  "ps -p 1 eww",
  "ps -axe",
  "ps auxe",
  "ps aux e",
  "gh api x -H X-HTTP-Method-Override:DELETE",
  "gh api x --header X-HTTP-Method-Override:DELETE",
  "gh pr edit 1 --base main",
  "gh pr edit 1 -B main",
  "git push --force",
  "git push origin x --force-with-lease",
  "git push --force-if-includes",
  "git push -f",
  "git push origin -f x",
  "git push --delete origin x",
  "git push -d origin x",
  "git push origin +x",
  "git push +x",
  "git push origin :x",
  "git commit --amend --no-edit",
  "git commit -m x --no-verify",
  "git commit -n -m x",
  "git commit -m x -n",
  "git push --forc",
  "git push --del origin x",
  "git push --mirror",
  "git push --pru",
  "git push origin refs/x:",
  "git push origin refs/x: y",
  "git commit --amen",
  "git commit --no-veri -m x",
  "git -c alias.p=push p -f",
  "git --config-env=alias.p=X p",
]
const orchestratorProbes = probes.filter((p) => /^(gh api|gh pr|git (-|push|commit)|git (log|diff|show) --output)/.test(p))

for (const [label, list] of [["template", probes], ["orchestrator", orchestratorProbes]] as const) {
  for (const probe of list) {
    test(`${label} globs deny ${probe} and the plugin rejects it with a hint`, () => {
      expect(globDenies(sets.find(([name]) => name === label)![1], probe)).toBe(true)
      expect(check(probe)).toContain("Shell call rejected by policy")
    })
  }
}

test("allowed ps forms stay allowed", () => {
  const rules = sets[0][1]
  for (const command of ["ps", "ps aux", "ps -ax", "ps -p 1", "ps -o pid,command", "ps -p 1 -o pid,command"]) {
    expect(decide(rules, command)).toBe("allow")
    expect(check(command)).toBeUndefined()
  }
})

const remoteMutations = [
  "gh pr close 1",
  "gh pr merge 1 --squash",
  "gh run rerun 1",
  "gh run cancel 1",
  "gh repo create o/r",
  "gh repo rename x",
  "gh repo delete o/r",
  "gh repo edit --visibility public",
  "gh repo archive o/r",
  "gh release create v1",
  "gh release delete v1",
  "tenon apply",
  "tenon apply --tags repositories",
  "brew uninstall jq",
]

test("remote mutations ask in the template and stay denied for the orchestrator", () => {
  const orchestrator = orchestratorRules()
  for (const command of remoteMutations) {
    expect(decide(sets[0][1], command)).toBe("ask")
    expect(decide(orchestrator, command)).toBe("deny")
    expect(check(command)).toBeUndefined()
  }
  for (const command of ["gh release view v1", "gh release list", "tenon status", "gh pr view 1"]) {
    expect(decide(sets[0][1], command)).toBe("allow")
  }
  for (const command of ["gh api repos/o/r --jq .name", "git push -u origin x", "git commit -m x", "gh pr edit 1 --title x"]) {
    expect(decide(orchestrator, command)).toBe("allow")
  }
})

test("read-only additions allow and their mutating neighbours do not", () => {
  const [template, orchestrator] = [sets[0][1], orchestratorRules()]
  for (const command of ["head -n 5", "tail -3", "tail -n 20", "launchctl list", "launchctl print gui/501/x", "uv tool list", "gcloud logging read 'severity>=ERROR' --limit 5", "gcloud batch jobs describe j", "gcloud batch jobs list", "gh search code x"]) {
    expect(decide(template, command)).toBe("allow")
  }
  for (const command of ["tail -f x.log", "tail -F x.log", "tail -fn 5 x.log", "tail -qf x.log", "tail --follow x.log", "launchctl bootout gui/501/x", "launchctl unload x", "uv tool install x", "uv tool uninstall x", "gcloud batch jobs delete j", "gcloud batch jobs submit j", "gcloud logging write l m"]) {
    expect(decide(template, command)).toBe("ask")
  }
  for (const command of ["git describe --tags", "git remote -v", "gh repo view o/r --json name", "gh search code x --repo o/r"]) {
    expect(decide(orchestrator, command)).toBe("allow")
  }
  for (const command of ["git remote add x y", "git remote -v add x y", "git remote remove x", "gh repo edit x", "head -n 5", "tail -3"]) {
    expect(decide(orchestrator, command)).toBe("deny")
  }
})

test("git list and get rules allow reads and ask for mutating flags", () => {
  const template = sets[0][1]
  for (const command of ["git remote -v", "git remote get-url origin", "git branch --show-current", "git branch --merged", "git branch --list", "git branch -a", "git branch -r", "git branch -vv", "git tag", "git tag -l", "git tag -l 'v*'", "git stash list", "git config --get user.email"]) {
    expect(decide(template, command)).toBe("allow")
  }
  for (const command of ["git remote -v add x y", "git remote show origin", "git branch -a -d x", "git branch -a -D x", "git branch -vv --delete x", "git branch -a -m x y", "git branch -a -M y", "git branch -r -c x y", "git branch -a --copy x y", "git branch -a --move x y", "git branch -a -u origin/x", "git branch -a --set-upstream-to=origin/x", "git branch -a --unset-upstream", "git branch -a --edit-description", "git branch -a -f x", "git branch --list --force x", "git branch -ad x", "git branch --merged main -d x", "git tag -l -d v1", "git tag -l -a v1", "git tag -l -s v1", "git tag -l -f v1", "git tag -l -m x v1", "git tag -l --delete v1", "git tag -l -ld v1", "git tag --list -d v1", "git stash list --output=f", "git config --get --add x y", "git config --get --unset x", "git config --get --replace-all x y", "git config --get --remove-section x", "git config --get --edit", "git config --get x -e"]) {
    expect(decide(template, command)).toBe("ask")
  }
})

test("the glob matcher follows the V2 rules", () => {
  const rules = [rule("ls *", "deny"), rule("ls -x", "allow")]
  expect(decide(rules, "ls")).toBe("deny")
  expect(decide(rules, "ls a b")).toBe("deny")
  expect(decide(rules, "ls -x")).toBe("allow")
  expect(decide(rules, "lsx")).toBe("ask")
})
