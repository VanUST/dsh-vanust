# GUIDE — working in dsh-kit

Дата проверки: 2026-12-27

## Сейчас

Цель и требования — в [плане](../state/workspace/plan.json), устройство и границы — в [архитектуре](ARCHITECTURE.md), слова — в [терминологии](TERMINOLOGY.md), правила агентов — в [AGENTS.md](../AGENTS.md); [реестр](INDEX.md) называет живые документы и их владельцев. По решению владельца первым экраном плана стала сводка; из неё можно перейти к графу, а рядом стоит вкладка Metrics с фильтрами по поручению, периоду старта и теме. Цифра в Metrics ведёт к работам и проверкам, а затраты идут по видимым ходам — отдельно от полных счётчиков сводки; без данных оценки нет. Архитектор держит цель, контекст, архитектуру и план сессии, пишет в согласованной области и поручает часть работы специалистам.

Где смотреть работу: требования — в [plan.json](../state/workspace/plan.json); записи агентов и вопросы владельцу — в [events.json](../state/workspace/events.json) (их пишет `workspace_event`); ходы и расход — из сессий DSH. Сводку из этих источников собирает [project.js](../plugins/workspace-plan/src/project.js). `state/views/` собирается, руками его не правят. Действующие границы — в [профиле](../profile/cordis.patch.yml), [проверке условий](../plugins/workspace-plan/scope.cjs) и [ограничениях обзора](../plugins/workspace-plan/src/requirements.js#L75-L95); архитектура их описывает.

Профиль и пакет применяет владелец; до установки работающий экран может быть прежним. Продолжает работу агент: `workspace_event open` возвращает `pending` и `planned`, `plan` задаёт будущий шаг, `start` с тем же id его начинает. Смена условий требования — новая версия. Проверяет не автор: `checked` или `issue` пишет независимый тестировщик, приёмку делает владелец; документы и реестр проверяет `make verify`.

В карточке требования раздел «How it works» объясняет, как достигнут результат, без кода; наблюдения тестировщика показываются отдельно. Это описание, а не доказательство. Когда меняется решение или устройство проекта, агент обновляет пояснение и [обзор](../state/workspace/overview.html); пояснение от прошлой версии помечено для пересмотра.

## Архив прежней версии

Всё ниже описывает прежнюю версию. Её план, панели и инструменты плагинов не описывают работу после перезапуска DSH. Пути `plugins/...` здесь исторические: старые плагины и клиенты удалены, нужный код — под `scripts/ledger/`.

Where the work stands: the panel's **Plan** tab draws the core's machine plan `state/views/plan.json` —
the owner's groups (needs a decision, deferred, proven, withdrawn or replaced, backlog), the
initiative counters and the open tasks; the core owns the grouping and the panel adds no stage of
its own. The **Requirements** tab builds each row from `docs/analysis/*.json` and reads the evidence
state (uncovered, verified, stale, an unknown build) from `state/views/coverage.json`; the debt flag
comes from `state/views/index.json`. `state/views/plan.md` is the same plan as a human projection,
regenerated with the other views and never edited by hand.

The same records without the client: the plan is `state/views/plan.md`; one requirement's evidence is
its row in `state/views/coverage.json` (state, case, reason, last run, run state, fingerprint)
together with the case record `docs/cases/<case-id>.json` (the run, its build and the `human`
fields); the requirement's text and criteria stay in `docs/analysis/<initiative>.json`. The panel
reads these files and writes none of them directly.

## 1. What dsh-kit is

`dsh-kit` installs a pinned **DeepSeek Harness** (`dsh`) and the 20 `@cc/dsh-*` / upstream packages
in the kit, then composes them into a **web profile** whose sessions run as one of the
**agent presets**. Not every plugin is mounted in that profile. It is a portable harness +
workbench, not an application: there is no server of the kit's own, no database, and no build
step. The artefacts are:

- `profile/cordis.patch.yml` — the profile patch: host rows, one `preset-*` declaration per role, the
  tool-family allow lists and budgets, the model routes.
- `plugins/inventory.json` — the single source of truth for which plugins ship: 20 packages, one
  of them the shared `@cc/dsh-host-kit` library rather than a plugin. The profile defines which
  rows are mounted; the workspace plan (`@cc/dsh-workspace-plan`) is enabled in the kit profile
  and in `plugins/inventory.json`, while the eleven retired project plugins are not installed. The panel opens from the session header button «Plan»; it also
  contains the Rules editor (**Plan → Rules → Save**, currently open live session only; the
  standalone report has no editor). The server `@cc/dsh-project-rules` stays in the profile;
  its client source is included in the Plan client. The client rebuild is in
  [README](../README.md). [Что читает панель](ARCHITECTURE.md#что-читает-панель) names what
  the panel reads.
- `plugins/cc-dsh-*.tgz` and `dist/plugins/*.tgz` — the packed tarballs. `scripts/lib/plugin-archives.mjs`
  reads both: old archives of current packages stay at their `localPin` paths, the packer writes each new version to
  `dist/plugins/`. A `localPin` is one path or an array of old paths: a bare filename under
  `plugins/` or a `dist/plugins/...` path. The installer excludes every listed path; old pins stay
  there for an existing profile's `file:` links, and the packer does not delete them.
  `retiredLocalPins` is not a keep-list: the 11 retired packages and their 15 archives were removed;
  it names their exact old `file:` paths only for the `kit-update` transition. A missing
  current replacement, any other duplicate name or any other second version of one package is
  refused; there is no automatic fallback.
- `rules/DEPLOYMENT.md` — the procedure the operator follows; `make verify` reads it.
- `state/` — the project ledger (REQ / TASK / TEST / DECISION rows + `events.jsonl` + `views/`) shared
  across machines; `docs/analysis/` is the design record per initiative.

### 1.1 How the harness is composed

`dsh` is the upstream harness; this kit does not fork it. The running tree is a Cordis Loader
composition built from three layers at boot: the bundle layers (`@deepseek-ai/dsh-base`,
`@deepseek-ai/dsh-web-app`), the profile patch
(`$DSH_HOME/profiles/web/cordis.patch.yml`, written from `profile/cordis.patch.yml`), and zero or
more `--patch` overlays. Every layer is an entry list; later layers patch earlier ones.

Two kinds of rows exist in that tree. **Host rows** mount once for the whole process (skills,
research-first, proof-guard, rtk, Hindsight, tool-families, workspace-plan, phone and the MCP
bridges). **Preset rows** are compositions: each `preset-*` declaration mounts its
own child plugins for sessions that select it. MCP tools are registered at the HOST before a preset
is chosen, which is why `@cc/dsh-tool-families` (a host row with per-preset allow lists) is the only
seam that can take them away from a role.

The system prompt is assembled from sections each plugin registers (persona, project instructions
from `AGENTS.md`, and the root or child policy). See
[the archived architecture](ARCHITECTURE.md) for the request path. The root policy is rendered per
session and frozen for a turn — a prompt change needs a new session or a restart to be observed.


## 2. Map of the repository

### 2.1 Directories

| path | what it owns |
|---|---|
| `plugins/<name>/` | one plugin per directory (source, `client.js`, tests, README). Packed with `node scripts/pack-plugin.mjs --dir plugins/<name>`. |
| `profile/cordis.patch.yml` | the composition: host rows, role presets, tool families, model routes, MCP bridges. |
| `rules/` | `DEPLOYMENT.md`, the operating procedure. |
| `scripts/` | the tree gates (`check-*.mjs`), the proofs (`*-proof.mjs`), `pack-plugin.mjs`, `kit-update.mjs`, `state-merge.mjs`, `test-all.mjs`. |
| `docs/` | the durable contracts and guides (§2.3). |
| `docs/analysis/` | one JSON Analysis Record per initiative: business outcome, requirements, architecture, decisions, trace. |
| `docs/cases/` | the case library: one JSON per acceptance case, plus `runs/` artifacts (gitignored). |
| `state/` | the project ledger: `req/`, `task/`, `test/`, `views/`, `events.jsonl`. Generated views are not edited by hand. |
| `reports/` | agent evidence artifacts (gitignored); never a contract. |
| `tests/` | acceptance tests and drivers run by `make test` and the case library. |
| `.tools/` | the driver-side browser stack a driver script imports: `playwright-core`, `axe-core`, `@axe-core/playwright`, `pixelmatch`; its `node_modules` is gitignored, `package.json` is not. |
| `.dsh/` | the workspace's runtime: `taskboard.json`, `rules.md`, session caches (gitignored except the board). |
| `Makefile` | `verify`, `test`, `cases`, `pull`, `provision*`, `session*`, `harness-guard*`. |

### 2.2 Commands you will actually use

```bash
make verify                  # tree gates: packaging, docs, glossary, role table, playbooks, schema, surface, budget, identity, drift (a running build behind the installation fails)
make test                    # every plugin test, acceptance file and proof script (stops at the first failure)
make test ONLY=notify  # one plugin's tests
make cases                   # run the case library (TAG=..., ARGS=...)
node scripts/kit-update.mjs --check [--json]   # what the installed machine is missing
node scripts/kit-update.mjs --apply --keep-model-config   # converge a machine (stop dsh web first)
node scripts/pack-plugin.mjs --dir plugins/<name>         # bump + repack + remove the package's old archives
make pull                    # git pull + merge the ledger (state-merge.mjs); never pick a side
make provision               # check the pinned external binaries; make provision-apply installs them
```

Measurement and repair tools (each is documented here so it has an owner; only the surface
lint is a gate — `make verify` runs it in its `--surface-lint` mode):

```bash
node scripts/audit-preset-composition.mjs   # per-preset composition: stated task, granted tools, first-request bytes
node scripts/audit-preset-composition.mjs --surface-lint   # the gate: a persona promise the allow list does not grant (class A), or a global tool no allow list names (class B, dead); exit 2 with a reason on a profile it cannot lint
node scripts/tail-pruner-savings.mjs [days] # what the tail pruner would have saved on the recorded sessions
node scripts/normalize-eol.mjs [--check]    # repair CRLF in shipped source (check-portability detects it)
```

Run a long command in the background (`bash` with `run_in_background`, then `job_output`):
`make verify` takes ~2 minutes and `make test` ~70 seconds on this machine, and the default
`run_code` budget is 120 s.

### 2.3 Documentation ownership (one fact, one page)

The repository used to keep durable contracts and runtime records side by side; this page is the
rule that replaced that mess. **If a fact is not in its owner below, it is not documented — add it
to the owner, not to a new page.**

| page | owns | never |
|---|---|---|
| `README.md` | what the kit is, install, the per-plugin catalog, the doc map | procedures, proofs, dates |
| `docs/GUIDE.md` (this) | how to work here: layout, commands, tools, presets, deployment/verification principles, traps | per-plugin specs, dated results |
| `docs/INDEX.md` | the registry: every live document's path, type, owner, purpose, next review and links; stale is computed, not stored | prose, specs, procedures |
| `docs/archive/PLAN.md` | the completed plan of record, archived 2026-12-16 (registered) | live state (it belongs to `state/views/`), general rules |
| `docs/OWNER-BRIEF.md` | the owner's instructions, quoted from chat: the basis an analysis record cites (its quotes are not edited) | live state, general rules |
| `rules/DEPLOYMENT.md` | the normative operating procedure: fresh machine, update, rollback, the isolated checks of a candidate harness version, the command set, the rules of operating | per-plugin catalog |
| `docs/TERMINOLOGY.md` | the words a report uses (Russian/English) | technical specs |
| `docs/ARCHITECTURE.md` | the subsystem boundaries and invariants, the order of the long-term results, the design map as a drawing, the presentation toolchain, the preset playbooks, the harness seam contract, the case library contract, the board journal decision and its proof boundary | layout, commands, procedures |
| `docs/analysis/<initiative>.json` | the design record and evidence trail per initiative | general rules |
| `docs/cases/<id>.json` | the observed acceptance cases | general rules |

### Документы: реестр и язык

The old "three documents" rule is retired. `docs/INDEX.md` is the one registry: every live document has a path, type, owner, purpose, next-review date, last review and links. The registry is written by the orchestrator; the owner confirms the purpose and term when a document is added, moved or reviewed. A registered domain document is allowed; an unregistered author `.md` in the root or under `docs/` is refused, and an ephemeral name (`plan-*`, `report-*`, `measure-*`, `snapshot-*`, a date or a task id) is redirected to `docs/cases/`, the journal or `state/views/` — a registry row does not legalise it. Stale is computed, never stored: a broken local link, a missed review date or a dependency changed after the review is one reason in the registry and in `state/views/docs.json`; a projection under `state/views/` is not a source and cannot make a document stale. Do not move or delete an existing document without the owner's confirmation (B21).

**One-day documents are not documents.** Versions, counters, task lists, per-stage plans and diaries live in the journal, the analysis records and the projections; a historical report stays a record. When a change makes a document false — a boundary, an owner, a contract, an invariant, a term or a command — correct it in the same task or name it in the report; a stale copy beside the real one is the failure.

**Words and the human layer.** The vocabulary is `docs/TERMINOLOGY.md`; one concept, one name. Every analysis record, case and task row carries `human {what, why, status, fromYou}` (at most 500 characters together): it is written on create and updated on close, shown before the identifier in the panel and plan, and it never changes the machine status or replaces evidence. Old records without it read with a `human_missing` warning. The language rules are generated from the glossary by `node scripts/check-glossary.mjs --emit-language-rules`; the packages carry byte-equal copies and do not keep a second list.

**Versions in force:** harness pin `@deepseek-ai/dsh@0.2.2-rc.5` · Node ≥ 24 · pnpm 11.7
(corepack). The installers and `rules/DEPLOYMENT.md` carry the same pin; `make verify` fails when
they disagree.

**Runtime records are not documentation.** Dated audits, handoffs, proofs, measurement reports
and session reviews are not live documents: their evidence lives in the case library
(`docs/cases/`), the analysis records (`docs/analysis/`), `reports/` (gitignored) and git history.
A page whose truth expires in a week does not belong in `docs/`. A completed plan the owner keeps as
the programme's source — `docs/archive/PLAN.md` — is archived and registered, not a runtime record;
the current state of the work lives in `state/views/`, not in the page.

### 2.4 Плагин состояния

`plugins/project-state/` (`@cc/dsh-project-state`) — владелец журнала, сущностей и проекций `state/`: сущности REQ/DECISION/TASK/TEST/PLAN в `state/req|decision|task|test|plan/<ID>.md`, журнал `state/events.jsonl` (append-only, с replay), `state/plan.yaml`, проекции `state/views/` с хешами `.hashes.json`, `snapshot()` и `verify()`; `state/clarity.ndjson` дописывает запись анализа. Модельных инструментов он не регистрирует: его единственная команда — `/state`, через неё ручная правка владельца из панели доходит до ядра (`origin: human`). Проекции не правят руками: `verify()` называет правку `view_modified`, а `regenerateViews()` перезаписывает файл.

**Кто ещё пишет состояние.** Запись анализа `docs/analysis/<initiative>.json` владеет требованиями, решениями, согласиями владельца (`approvals[]`, `productAcceptances[]`) и принятым доказательством; таскборд `plugins/taskboard/` — исполнением в журнале `.dsh/taskboard.events.ndjson` (`.dsh/taskboard.json` — производный экспорт); библиотека кейсов `plugins/test-cases/` — измерениями в `docs/cases/` (прогоны — `docs/cases/runs/`); реестр `docs/INDEX.md` — живыми документами, а его проекция — `state/views/docs.json`.

**Проекции и для чего они.** `index.json` — машинный контракт панели и её первого экрана: счётчики, строки REQ/TASK/TEST со стабильными полями, `debt` и `drift`. `counters.json` — бейдж в заголовке сессии. `plan.json` — машинный план экрана Plan; в каждом пункте есть `estimate`, `timeLimit`, `estimateHistory`, `timeLimitHistory` и `fact` — календарный размах работы, неизвестное значение `null`, не ноль; `plan.md` и `state/plan.yaml` — его человеческая копия и копия для первого сообщения сессии. Оценка, предел времени и факт затрат пункта плана — в `plan.json` и `plan.md`; прогноз и условие опровержения требования или решения — в `docs/analysis/<initiative>.json`, прежние значения — в `history[]` той же записи. `coverage.json` — покрытие требования: состояние, кейс, причина, последний прогон. `cases.json` — индекс кейсов, `docs.json` — реестр документов. `board.md`, `digest.md`, `snapshot.md`, `traceability.md` и `map/REQ-*.mmd` — человеческие проекции доски, сводки и трассировки.

**Что читает панель и что пишут службы.** Панель `project-state-panel` читает `state/views/index.json` (требования, доска, тесты), `plan.json` (Plan), `coverage.json` и `docs.json`, сущности `state/task|test/*.md` при открытии карточки и записи `docs/analysis/*.json`. Пишет она только через команды: статус задачи — `/taskboard owner-status` (строкой владеет таскборд), требование — `/analysis upsert` с ревизией записи, поля TASK/TEST — `/state` с проверкой ревизии. `state-feed` вставляет в корневую сессию компактное сообщение первого уровня: digest, открытые задачи, snapshot и указатели на `digest.md`, `plan.md`, `coverage.json`, `snapshot.md` и `ARCHITECTURE.md` (26 650 → 1 685 байт); текст страницы архитектуры не копируется — только её путь при изменении, а хеш по-прежнему считается по исходному файлу `ARCHITECTURE.md`.

**Что читать перед работой.** Перед правкой требования, задачи или доказательства: `state/views/index.json` — что существует; `state/views/coverage.json` — чем требование доказано и на какой сборке; `state/views/plan.json` или `plan.md` — что делать дальше; `docs/INDEX.md` — какие документы живые. Границы и контракты — в `docs/ARCHITECTURE.md`, слова — в `docs/TERMINOLOGY.md`.

## 3. Tools the harness gives an agent

The tool list is per preset (§4); the families are:

- **Shell and files**: `bash` (or `pwsh`), `read`/`write`/`edit`, `glob`/`grep`, `outline` (a code
  skeleton: symbols with line ranges, first-line docstrings — use it before reading a big file),
  `working_directory`, `job_*` (background jobs), `read_image`.
- **Web**: `web_search`, `web_fetch` (resources only where the preset allows).
- **Skills**: `skill` loads a `SKILL.md` procedure from the project library under
  `.agents/skills/`. A skill is a procedure, not a fact: facts live in the tree.
- **Taskboard**: `task_create`/`task_update`/`task_get`/`task_list`/`task_note`/`task_link`/
  `task_close`/`task_cancel`/`task_pause`/`task_resume`/`task_stop`, and `task_batch` for a set of
  operations in one step — the ledger of work in flight (§6).
- **Analysis** (per preset): `analysis_read`/`analysis_upsert`/`analysis_check`/`analysis_impact` —
  the design record and its gates (§7.1). The preset decides, not the depth: the architect owns
  `analysis_upsert`, so a delegated architect child writes the record; the root checks and reads.
- **Test cases** (per role): `case_record`/`case_update`/`case_run`/`case_suite`/`case_gate`/
  `case_list`/`case_get`/`case_verify`/`case_supersede`/`case_deprecate`/`case_drift` (§7.2).
- **Delegation** (root only): `delegate_task`, `delegate_review`, `subagent`, `send_message`,
  `list_agents`, `wait_agent`.
- **Design map** (owner draws; agents read): `map_list`/`map_read`/`map_lint` for the root and
  the architect; no preset has `map_edit`/`map_render`, and a needed change is reported to the owner.
- **Hindsight memory**: `hindsight_search_pages`/`hindsight_read_page`/`hindsight_reflect`
  (recall) and `hindsight_ingest_document`/`hindsight_capture_initiative` (write). Memory is a past
  record, not a live reading — check a claim against the code before relying on it.
- **Kit extras**: `codex_signin_start`/`status`/`cancel` (the ChatGPT subscription route),
  `delegation_brief` (renders a brief), `present` (declares deliverables), `ask_user_question`,
  `todo_write`, `create_goal`/`update_goal`, `skill_*`.

`run_code` runs a TypeScript program against those tools: it can call several tools, filter their
output and print only what matters. Its output is still a tool result — keep it small. The SDK
declarations are not printed in the prompt: a short header lists the visible modules and MCP
servers, and `sdk_api({ module } | { server } | { names })` called from inside a program returns
the exact declaration (the answer the prompt used to carry), so an unfamiliar tool is one call
away. There is no "show me everything" form: one reply is capped, and a larger selection is
refused with the sizes it would have cost.

## 4. Roles and presets

A **preset** is a tool list plus a persona; a **role** is a name the orchestrator resolves to a
preset (`ROLE_PRESETS`). Ten declarations exist: `orchestrator` plus nine working roles.
PTC is the tool executor for every preset by default — `standard`, `ptc` and every role preset
below: the host profile disables `tool-executor-native` and enables `tool-executor-ptc`.

| preset | role names | what it is for | shell | notable tools |
|---|---|---|---|---|
| `orchestrator` | Orchestrator | root: shapes work, delegates, accepts | no | write/edit, taskboard, analysis, delegation, design map (read), cases (intake) |
| `architect` | ARCHITECT, SYSTEM-DESIGNER | design decisions and review of changes on the expensive route (`gpt-6.3-astra`) | yes | read/grep, web, shell, PTC, design map (read), delegation (as root) |
| `ux` | UX/UI, DESIGNER | designs and proves an interface in a browser | yes | Playwright, present |
| `presenter` | PRESENTER, SLIDES | decks and boards for a non-specialist | yes | presentation, dashboard, Playwright |
| `backend` | BACKEND, API | implements the change, proves with the product | yes | shell, case runner |
| `devops` | DEVOPS, DEPLOYMENT, OPS, SRE | owns the running deployment; one live task per chat | yes | jobs, web, case runner, no browser |
| `research` | RESEARCH | finds what exists outside the repo, cites it | no | papers, web, write |
| `gatherer` | CONTEXT, GATHERER | reads the current system, returns a `file:line` report | yes | read/grep/glob, no write/edit |
| `tester` | TESTER, QA, CRITIC | the one acceptance seat: authors and measures the acceptance case, and attacks a running behaviour on a disposable copy | yes | full case surface, scoped write, `present` for the artefact it measured; the Playwright MCP browser for reconnaissance, and the driver script runs `<kit>/.tools` (`playwright-core`, `axe-core`, `pixelmatch`) as the acceptance evidence |
| `docs` | DOCS | keeps documentation true | yes | write/edit, web, case library (read only) |

Rules of the roster: a role label keeps ONE preset (`preset_conflict` otherwise); one role reuses
ONE live child session, so close a task (or attach with `taskId`) before the next brief; a role
outside the table needs an explicit `preset`; `AUDIT` is refused as a name (choose ARCHITECT for
review or TESTER for acceptance), and `REVIEWER` is refused because review is the architect's job.
Tool families are enforced by `@cc/dsh-tool-families` allow lists in the profile, so a role
cannot use a family it was not granted — the brief cannot talk around it.

## 5. Deployment principles

### 5.1 The profile is composed at boot

`dsh web` composes the profile from bundle layers + `$DSH_HOME/profiles/web/cordis.patch.yml` at
boot. A plugin, a preset or a profile row is **not visible to an already-running server**: a change
needs a restart. Never edit the installed profile while `dsh web` runs — a re-compose can half-mount
the host and kill the session that is editing it.

`./start.sh` is the sanctioned boot: it runs `scripts/kit-update.mjs --check --fetch` and, with an
interactive stdin, applies the pending kit change before booting. It then starts the installed
`dsh` wrapper, which applies drift when the profile port is free and refuses while a server runs.
`--apply` writes the profile files,
installs the packed tarballs and writes `rules/DEPLOYMENT.md` into `$DSH_HOME`. It also installs the
pinned harness when the machine carries another version — refused while a `dsh web` server runs
anywhere on the machine — and re-applies the kit's harness patches after the install (the harness
identity guard, the web token and the deepseek-flash compaction threshold); `--no-harness` leaves
the installed harness alone. The launch wrapper `scripts/dsh-wrapper.sh` applies with
`--keep-model-config`, which preserves the machine's `agent-default-model` row
(provider/model/effort); `./start.sh`'s own apply and a plain `--apply` overwrite it with the kit's
values (`deepseek-official/deepseek-flash` at `high`; owner, 2026-12-14).

### 5.2 Tarballs, versions, and the old one

`node scripts/pack-plugin.mjs --dir plugins/<name>` bumps the patch version, packs
`dist/plugins/cc-dsh-<name>-<version>.tgz`, **deletes that package's older archives** in both
`plugins/` and `dist/plugins/` except every path its `localPin` names (one path or an array), and
updates the source `package.json`. Installers read both directories through `scripts/lib/plugin-archives.mjs` and
refuse a missing current replacement or any other second version of one package; there is no
automatic fallback. For a profile that already has the full set, new archives and replacements
with changed filenames are installed with one `pnpm add`; the external versions stay as installed.
The installed profile's `package.json` keeps a `file:` reference to the version it was installed
with, so after a repack a machine must be converged (`kit-update --apply`) before its next
restart; the running server uses its installed `node_modules` until then.

`make verify` checks `tarball:matches-source` for every shipped package: a packed file that differs
from its source fails the gate. Test files are packed only if the plugin's `package.json` `files`
lists them (the orchestrator packs only the module and README).

### 5.3 What the gates can and cannot see

`make verify` reads the tree (paths, packaging, documentation, schema bytes); `make test` executes
it (plugin tests, acceptance tests, proof scripts). Neither boots a web profile. A preset that
composes in `--dump-config` can still fail to mount, and the only proof is a booted server whose
roster is read (§10, trap 1).

### 5.4 The live server and the second server

Rules for a change that must not break the live `:3080` deployment: never restart it from inside a
session it hosts; prove composition on a second server on a spare port with a copy of the profile
(or a `--patch` overlay); kill the proof server by PID, never `pkill -f "port <n>"` from the same
shell command (the pattern matches the shell itself). `script -qec "node ... --no-open" /tmp/log`
gives the process a TTY so the launch URL is printed; without one the URL never reaches the log.

### 5.5 The harness from a phone

Основной путь — кнопка «Телефон» в веб-интерфейсе; телефон и ПК работают через Tailscale Personal: [правила развёртывания, §8.4](../rules/DEPLOYMENT.md#84-телефон-через-tailscale-personal). Описанный ниже ADB — только диагностика без VPS.

The panel is the same web app in a phone browser. `scripts/phone-connect.mjs` forwards the phone's own
`:3080` to this machine's `:3080` over the ADB cable (`adb reverse tcp:3080 tcp:3080`): no firewall
rule, no rebind to a LAN address. **The tunnel is loopback-only on this machine, not on the phone** —
the phone-side listener binds every interface (`::`), so a device on the phone's Wi-Fi can reach the
port too and gets `401` without the session cookie. Keep the phone off untrusted networks while the
tunnel is up, and treat the port as open on that network.

```bash
node scripts/phone-connect.mjs      # tunnel + open the panel on the phone
adb reverse --remove tcp:3080       # undo; unplugging the cable does the same
```

The panel admits a browser only through the token URL `dsh web` prints at boot. That URL is the
login, not a per-visit step: the server answers it with a signed cookie (`cookieMaxAgeDays`, 30 days
by default) that survives a server restart, so the phone stays in and can keep the plain address on
its home screen. `start.ps1` leaves the running process's URL in `$DSH_HOME\web-url.txt`, which is
where the script reads it first; when that file is missing or stale (a server booted without
`start.ps1`), the newest `?token=` URL in the browser history is the fallback, and `--url` overrides
both. A URL from an earlier process is refused by name instead of being opened into a 401 page. The
tunnel dies with the cable, so the script is what to run after plugging the phone back in. A tab the
script opens from another app is a cross-site navigation, and a `SameSite=Strict` cookie is not sent
on it: if the browser shows the login text, one reload fixes it.

Revoking the phone's access: delete or replace the `client-connection/browser-session` record in
`$DSH_HOME\.credentials.yaml` (the next activation of the connection reloads it), clear the phone
browser's data, and revoke USB debugging on the phone (Developer options → Revoke USB debugging
authorizations); deleting `%USERPROFILE%\.android\adbkey` also drops this machine's adb key. USB
debugging grants any process on this machine a shell on the phone — switch it off when the cable is
not in use.

Installing the panel as an app: the frontend ships the manifest and icons but no service worker, and a
browser offers that install (a home-screen icon that opens without browser chrome) only to a page
whose worker answers a navigation. `node scripts/phone-pwa.mjs --apply` writes a pass-through worker
into the installed frontend and registers it from `index.html`; it caches nothing, so the panel is
never served stale. The patch lives in the installed package, not in the kit: a harness upgrade
replaces it, `--check` says whether it is still there, and `--remove` takes it out.

The installed icon and the `am start` intent both open a page from `401` until one more harness patch
is in place: the session cookie is set with `SameSite=Strict`, which a browser withholds from a
navigation started by another app — the icon is such a launch. `node scripts/harness-cookie-samesite.mjs
--apply` changes that attribute to `Lax`, which is sent on a top-level GET navigation and still
withheld from cross-site subresources and POSTs; it takes effect at the next boot of `dsh web`, because
a running server keeps the module it loaded. Same lifecycle as the worker patch: installed package,
replaced by a harness upgrade, `--check` reports the state.

Reaching the panel from another network: `tailscale serve --bg --https=443 http://127.0.0.1:3080`
publishes it at `https://<machine>.<tailnet>.ts.net/` **inside the tailnet only** — nothing is open to
the internet and the harness keeps listening on loopback. The harness must know that address, or its
`/api` browser-trust fence refuses the page's own calls (`403 forbidden` while a same-origin request
gets `401 unauthorized`): the address goes in the profile layer as the `trustedHosts` of the
`connection` row, because a restart from the panel passes no `--trusted-host` flag and the address
would be missing exactly when the remote page loads. **Edit the profile of the home the server
actually reads.** One rule, one home: `$env:DSH_HOME` overrides; otherwise `~/.dsh` is the
canonical home (the harness default). The legacy alias `~/.npm/dsh` is a fallback only when
`~/.dsh` has no `profiles/` — `install.ps1`, `start.ps1` and the launcher wrapper
(`scripts/dsh-wrapper.ps1`) resolve it exactly this way, so the profile they converge is the profile
the server reads, and a home equal to the user profile is refused. A second home's profile changes
nothing and looks exactly like a rule that did not apply; `sessions/` under the home is the tell: the
live one has files written now, and `node scripts/session-backup.mjs check` names what the live store
has lost. The
phone joins the tailnet, opens `https://<machine>.<tailnet>.ts.net/?token=…` once — `node
scripts/phone-connect.mjs --remote <machine>.<tailnet>.ts.net` rewrites the login URL for the device —
and installs the panel from that origin as an app (Chrome's install item, `org.chromium.webapk.*`); that
icon works on any network and keeps its session as a cookie signed with the durable secret.

## 6. The taskboard — the ledger of work

- Every change is a task: `task_create` (objective, scope, non-scope, acceptance, `steps`, `reqIds`
  or `reqId`), `active`, then `review` and `task_close` with `resultSummary` + `resultEvidence`.
  The close is refused without both, and refuses a task that is not in `review`. A close that
  accepts measured case runs also passes `resultRuns` (`{caseId, runId, coveredCriterionIds}`):
  the Analysis Record writes `trace[].tasks[].evidence` from those references and can prove the
  requirement, and the same close refreshes the requirement's `state/req` row.
- `needs-rebrief` is open work whose brief no longer fits: it stays on the board until a new brief
  and is `cancelled` only as a terminal decision.
- A task's **scope is a file claim**: entries that start with a path token (a file with its
  extension, a directory with its trailing slash) are checked; `delegate_task` refuses
  `scope_overlap` when an ACTIVE task claims the same file or a containing directory. Prose entries
  claim nothing, so write the paths first and the prose after them.
- Each chat has its own board. The workspace history is one paged read (`task_list` scope
  `workspace`); another chat's rows are read-only.
- A role reuses one child session. Close or attach before the next brief; a second role name for
  the same preset is a naming error, not a second seat.
- `DEVOPS` runs one live deployment task per chat (`devops_lane_busy`): a deployment is accepted
  before the next one replaces the runtime it measured.
- Acceptance evidence is the command, its output and the exit code (or one browser observation),
  not a child's summary. `task_close` on a child's word is how the board starts lying.

### 6.1 The order of the long-term results

Results are built in order; each depends on the ones before it. The order changes on evidence, never
on the number of closed tasks. The state of each initiative is the generated view `state/views/plan.md`.

| # | Result | Depends on | Done when |
|---|---|---|---|
| 1 | The board write loses no confirmed row and passes no forgery | — | acceptance cases green on the accepted bytes, red on the previous version; the version is deployed |
| 2 | The shell check record is resolvable and honest about authorship | 1 | a false record is cleared by the area owner with a reason; a surviving edit still refuses |
| 3 | A subagent start knows both activation shapes and lives in one place | 2 | the orchestrator carries no form fields; both shapes are checked; the seam contract is written down |
| 4 | The request is measured through a harness session, not by guesswork | 3 | one step shows which section changed and where the sent bytes first diverged; a comparison changes one factor |
| 5 | Context rules change only on measurement | 4 | every change has a before/after measurement and behaviour did not regress |
| 6 | An architecture-conformance check runs on one pilot | 3 | a change that breaks an accepted boundary does not reach acceptance; moving a block on the map does not stop work |

### 6.2 The architect and the two panels

The chat header switches between two panels, Оркестратор and Архитектор; each opens that session's
native feed. For the architect's current model and the available routes, see the
[profile settings](../profile/cordis.patch.yml#L953-L957). Questions and answers go
through `ask`/`reply` verbatim and are stored in the chat row, not in the parent session journal.
One open question per chat; `waitUntil` only marks it overdue. An answer to an old snapshot is
refused `architect_answer_stale`; a brief has ten fields and an incomplete one sends nothing. The
orchestrator and architect are equal interlocutors; the architect has no execution control. On a
review, `ask` names the `taskId`; the taskboard measures that task's changed files from
`baseCommit`, `reply` returns `reviewed`/`remarks`, and the review goes to the common journal and
`state/views/reviews.json`; the share counts unique current files (SHA-256), not repeats or stale
versions. H12 (root architect) is not enabled: it needs agreement on R-H26 AC1, H04 rev 6,
ARCH-H-8 and ARCH-H-10. H13 is an agreed target contract: packages are not rebuilt or installed
and there are no independent cases. H07's wrong-product red has not been obtained. The current
plan is [state/views/plan.md](../state/views/plan.md).

### 6.3 Preparations and retries

Compatible cases share one preparation (`preparationId` from `groupKey` and `attemptNo`); its record
is immutable. A confirmed `causeId` exists only after both the preparation and its `probe` fail. A
failed shared preparation records `affected[]` with `runId: null`; a row stays open until a later
successful run measured the same `causeId`, case version and `checkId`. `case_retry` by `causeId`
repeats the preparation and measures only open affected checks; a changed case version runs as the
full set. The board keeps one investigation per `causeId`, even when the task is closed. `buildHash`
is the measured `drift.running` build while `in-sync`; the run fingerprint names the test and case
surface, not the environment. A scenario case needs intermediate steps and checks; a wrong middle
state fails even when the final result is right.

## 7. Acceptance: analysis, cases, and what counts as proof

### 7.1 The Analysis Record and its gates

An L1/L2 change starts with ONE record in `docs/analysis/<initiative>.json` (`analysis_upsert`):
business outcome (separate from the requested solution), process, requirements (BR/FR/NFR with
acceptance), architecture (components with an owner, contract impact), data, contracts, invariants,
decisions, trace. `analysis_check` must pass before `delegate_task` accepts a delegation with
`changeClass` + `analysisId` + `requirementIds` (the FR/NFR ids, not the REQ ids).

**Architect answer for requirement intake.** The architect writes the answer in the intake blocks — `Requirement`, `Case`, `Decision`, `Item` or `Plan item` with fields; the parser `scripts/lib/plan/intake.mjs:15-17` is the one owner of that grammar, so this guide does not repeat the table. The owner previews and commits the parsed answer. A requirement from the owner is confirmed at intake by that commit (`source.by: owner`) and the record stays ready. A requirement from a document keeps the document as its source (`kind: 'document'`, sha256 and section); new requirements arrive as drafts, and the owner's confirmation plus `status: ready` is the last write after cases and plan items.

**An architecture change is consulted before it starts.** Set `architectureImpact: true` when the
change adds a component, changes a contract, changes who owns data, or brings a new external
dependency. `delegate_task` then refuses `architect_consult_required` unless the record holds an
`ARCH-` decision in `decisions[]`, and refuses `analysis_required` when the record names no component;
`analysis_impact` names the requirements, components, contracts and tasks the change touches and
reopens the record as `draft`. For a decision linked to the requirements of the work, the owner
must approve it before a dependent task starts: `approvals[]` carries `kind: 'architecture'`,
`decision: 'approved'` and the current decision hash; without it `delegate_task` refuses
`analysis_decision_required`. Unrelated tasks and research are not blocked, and the owner's product
acceptance is not checked there.

Acceptance and document intake follow the same version rules. A product acceptance names the
measured `buildHash` (sha256 of canonical `{profileHash, plugins}` from `drift.running`, only when
`in-sync`; without a measurement or `drift` the write is refused `build_measurement_unknown`), the
current requirement versions, the decision hashes and the live `state/plan` revisions. Every live
plan item must be named at its live revision; a missing item or a plan read error is refused. An old
acceptance stays in history when they change. Document intake requires the preview's `documentHash`
(`document_hash_required`, `document_changed`), keeps `kind: 'document'` as the source (a `pasted:`
path is checked by its embedded sha256 and section, not read as a file), repeats safely by
`operationId`, confirms a previously changed draft once, clears its own pending impacts and returns
the record to `ready`, and writes the owner's confirmation last; a requirement refused by the parser
is not confirmed.

The record mirrors every requirement into the project ledger as a `REQ` row with criteria. A
requirement becomes `proven` in one of two ways, and neither accepts a text claim: a
`task_close` hands the record the accepted case runs (`resultRuns`), and the analysis service
writes the evidence object and proves the requirement only when ONE run covers every current
criterion and the case carries its saved wrong-product red; or a direct `analysis_upsert` to
`proven` is refused unless a `TEST` row covering the REQ carries a passed red and green run
(`<runId>:red:fail` + `<runId>:green:pass`). A green-only measurement is not a verification.
If the case surface is not mounted in your session, delegate the case to TESTER rather than
hand-editing the ledger.

### 7.2 The case library

A case is one observed behaviour, stored as `docs/cases/<id>.json`: `source: human` for a
requirement the owner stated (status unverified until a run measures it), `automated: true` with a
`testPath` + `runCommand` when it can be a test, `automated: false` + a named reason when it cannot.
`case_run` executes the stored command and records exit code, duration, command hash, the driver's
`CASE_SUMMARY` metrics and artifacts under `docs/cases/runs/`. A red run needs a negative control
(`CASE_NEGATIVE_CONTROL`) and, for acceptance, the **wrong product**: a copy of the previous
version, not the current tree with a flag flipped.

`case_gate` closes a task only when a case is automated, measured, not stale, and its author and
runner are not the preset that implemented the task — an agent cannot sign off its own work. The
gate reads the implementer preset from the case's own linked task row: a TESTER row that authors
and runs its case is refused `SELF_AUTHORED` even when the implementer was another seat.

### 7.3 What to run, per change class

| class | what it means | proof |
|---|---|---|
| L0 | a local fix with no contract/architecture/data change | run the product once, quote it |
| L1 | a contained feature inside the existing components | `make verify` + `make test`, a case when the behaviour is worth pinning |
| L2 | cross-component, contract, data, security, money, migration, concurrency | everything above plus an independent acceptance case (TESTER), red on the wrong product, then green |

## 8. Working rules

The rules are not written on this page. Their one owner is the `Development rules` paragraph of
`ROOT_POLICY` in `plugins/host-kit/lib/legacy-policy.mjs`. The checks compare documents with it;
the former orchestrator plugin that injected it into every root session is no longer mounted. It
covers one owner per rule, a registered tool that is not yet a behaviour, a defect found by
running rather than reading, the smallest change that is complete, what you skipped, and the rule
that a change in the kit only counts once the machine is converged and restarted. A second copy here
would drift, and the copy nobody reads is the one that wins — so this page keeps §9 instead: the
traps each rule prevents. The long form of the smallest-change discipline is the `ponytail` skill,
loaded when the work is a code change. The orchestration half of the same policy (the taskboard,
batching, the runtime lane, scope as a claim) is in that text too, and is not restated here.

## 9. Traps measured here (each cost a retry)

These are the failures this repository produced in one day. The rule beside each is what prevents
the next one — they are the reason §8 points at the rules instead of restating them.

1. **A preset composes but never mounts.** `--dump-config` showed the row, the boot log was silent,
   the composer picker simply lacked it. Cause: `tool-todo` requires its config (`allowParallelInProgress`)
   with no default; a preset row missing a required plugin config fails the WHOLE preset mount.
   Rule: copy a neighbouring preset's rows verbatim (configs included), check the module's schema
   when writing from memory, and prove a preset by booting a profile copy and reading the roster
   (`[role=menuitem]`), not by `--dump-config`. If absent, bisect the plugin rows.
2. **A role spelling in the requirement was not a spelling in the code.** `OPS` resolved to
   `undefined` although the requirement named it; the independent case caught it in a green run.
   Rule: every spelling a requirement lists becomes a unit-test assertion; grep the role table.
3. **The case could not close its own verifying task.** `case_gate` reads the implementer preset
   from the case's linked task row; when TESTER authors AND runs the case, its own row is refused
   `SELF_AUTHORED`/`SELF_RUN`. Rule: link the case to the task that implemented the change (the
   `case_update` surface carries `linkedTaskId` since 2026-11-27, and the gate now reads that link
   from the case records themselves — see §"A case can be linked after recording").
4. **A red measured on the current tree is not a red.** Acceptance evidence needs the wrong
   product: a copy of the previous version (`git archive HEAD` into `/tmp`, byte-verified), the same
   driver, exit 1. Rule: `case_run --red` against that copy with a negative control; never a flag
   that makes the current code fail.
5. **`make verify` exceeds the 120 s `run_code` budget.** It takes ~2 minutes. Rule: run it as a
   background job and read `job_output`; same for `make test`.
6. **`pkill -f "port 3082"` killed the shell that ran it** (the pattern matches the shell's own
   command line). Rule: `pgrep -f` then kill by PID.
7. **A proof server printed no launch URL** because its stdout was not a TTY. Rule: start it under
   `script -qec "node ... --no-open" /tmp/log`.
8. **The installed model default is machine-owned.** `kit-update --keep-model-config` preserves
   the installed `agent-default-model` row; plain `kit-update --apply` (and `./start.sh`) writes the
   kit's value. Rule: a per-role effort default belongs in `role-model` rules, not in that row, and
   a machine that must keep its route is converged with the flag.
9. **The same list lives in several files.** A new role touched `PRESET_IDS`, `ROLE_PRESETS`,
   `DEFAULT_ROLE_TOOLS`, `KNOWN_PRESETS`, the tool-families proof copy, `KIT_PRESETS`,
   `check-prompt-playbooks.mjs`, the role table and the procedure. Rule: when adding a role, grep
   for one existing preset id across the tree; every hit is a place to update.
10. **The packed tarball and the installed profile disagree after a repack.** The running server
    keeps its installed `node_modules`; the installed `package.json` still points at a deleted
    tarball until a convergence. Rule: repack, then `kit-update --apply` before the next restart.
11. **Another workstream's uncommitted changes sit in the same tree.** Rule: commit by explicit
    path and read back the staged set; never stage the whole tree, never revert a sibling's file.
12. **The root session may not receive the case tools** even though the policy describes them.
    Rule: check the tool surface (`typeof tools.case_record` in `run_code`); if it is absent, the
    case belongs to a TESTER delegation — do not hand-edit `docs/cases/` or `state/test/`.
13. **A prompt or persona change does not reach a running session** (its system prompt is frozen
    for the turn/session). Rule: activate with a restart; prove the new text on a second server.
14. **`analysis_upsert` arrays replace wholesale.** Sending `requirements` without the other rows
    drops them, and a trace task link cannot be removed from a ready record. Rule: always resend
    every row, keep the task links, and prove per milestone.
15. **`task_update` to `review` is refused `steps_incomplete`** unless `stepsDone` equals the
    number of `steps`. Rule: set `stepsDone` to the full count, then close.
16. **A normalization change broke the record's own fingerprint.** The raw file matched, the
    normalized one did not, and every `task_close` refused `analysis_stale`. Rule: recognise
    legacy forms by form version, and re-measure after touching normalization.
17. **The task class at close counted a sibling workstream's edits.** Rule: write the baseline of
    dirty files when the row is created, and count only the files this row changed.
18. **A refused delegation wrote the row before the service check.** A half-written row broke board
    reads. Rule: a gate refusal writes nothing; if it wrote, that is the defect, not a detail.
19. **A running session cannot accept a change in its own tree.** The process runs the build loaded
    at start; acceptance is a separate process: `node scripts/accept-task.mjs --id <taskId> --run
    <caseId>:<runId>` (or `--require <req>=<case>:<run>[:AC-1]`), with no server restart.
20. **The map readability lint does not count notes.** A page scored 100/100 while two notes
    overlapped and one was clipped. Rule: read the page by eye; the score counts nodes and arrows.
21. **An open `review` row cannot be closed by a separate process on its own.** It needs its own
    run, the area owner's `shellResolution`, or the child's stop; do not fake the class or borrow
    someone else's run. Rule: name the blocker and resolve it through the owner.

## 10. Orchestrator proposals for this class of defect

The owner asked how the orchestrator preset should prevent this class: a rule that lives in two
places, a tool that exists while the behaviour does not, and a root that starts work without the
context it needs. Only some of it can be a prompt rule; the rest needs a deterministic gate. Each
proposal names its cost and the decision it needs.

**Deterministic (a script or a refusal can enforce it):**

1. **A preset-config schema gate (ADOPTED, 2026-11-27).** `scripts/check-preset-configs.mjs`, run
   by `make verify`: it parses the profile, resolves every preset plugin module from the installed
   harness and validates each row's `config` against the module's own schemastery `Config` without
   booting. It catches the required-config class of trap 1 (147 rows validated, 1 unverifiable,
   0 refused on the current tree; a profile with the devops `tool-todo` config removed is refused
   with `$.allowParallelInProgress missing required value`). It does NOT replace a real boot: a
   preset can still fail to mount for a reason no config schema sees. A full mount proof (copy the
   profile into a throwaway `DSH_HOME`, boot on a free port, read the roster, assert 12 presets, kill
   it) remains the stronger form and is still an open decision (cost: one server boot, ~20-30 s).
2. **A rule-ownership scan (proposed; the script does not exist yet).**
   `scripts/check-rule-owners.mjs`: for a short list of literals that must
   agree (preset ids, role spellings, model effort defaults, role tables), report every file that
   states them; a difference is a named finding. Cost: a list of owners to maintain + false
   positives; run as a warning first, then as a failure. Decision: which literals are worth
   guarding.
3. **A case can be linked after recording (ADOPTED, 2026-11-27).** `case_update` accepts
   `linkedTaskId`: the write keeps the compare-and-set, drops the recorded verification (the green
   artifact named the previous task, `RUN_MISMATCH`) and KEEPS the wrong-product red, so one fresh
   green re-verifies the case against the implementing task. Fixes trap 3 without hand-editing a
   case or a TEST row.
4. **A read-the-guide gate.** The first `delegate_task` or product `write` in a workspace that has
   `docs/GUIDE.md`/`AGENTS.md` is refused until that file has been read in the session (the read
   tool's event is the evidence). Cost: a small pre-execute guard, an escape hatch for a typo fix,
   and the risk of a refusal when the guide is not the missing context. Decision: enforce, or keep
   it a prompt rule.

**Prompt rules (cheap, not enforceable):**

5. **The guide is named in the root policy.** One line: before touching a repository you have not
   worked in this session, read its `AGENTS.md` and `docs/GUIDE.md`; name the rule you are following
   in the task note. Cost: a few hundred bytes per root; no enforcement.
6. **A context question before the first change.** The root states, in the task note, the three
   facts it relies on (which doc/contract owns the rule, which command proves the behaviour, which
   resource is shared). A missing fact becomes a CONTEXT brief instead of an edit. Cost: one extra
   sentence per task; no enforcement.
7. **The defect class is named in the development rules (ADOPTED, 2026-11-27).** The
   `Development rules` block in `ROOT_POLICY` carries one-owner, tool-is-not-behaviour,
   prove-by-running, the smallest complete change, what you skipped, and rule (f): a change in the
   kit is not in force until the machine is converged and the server restarted. Rules (a)-(c) name
   the measured shapes (a preset that mounted nothing, a role alias, a self-authored case). The
   guide keeps neither list: §8 is a pointer, and `scripts/check-documentation.mjs` refuses a copy.

**Where the current design already prevents it:** the tool-families allow list (a role cannot use
what it was not granted), the proof-guard write scope, the analysis gate (L1/L2 needs a record),
the case gate (independence and provenance), `tarball:matches-source`, and the one-live-deployment
lane. The proposals above are the missing half: context, mount, and the duplicate-rule scan.

## 11. Extending the kit

- **A plugin**: add `plugins/<name>/` with `package.json` + `README.md`; add an inventory row; mount
  it in `profile/cordis.patch.yml`; pack it; `make verify` (it checks the tarball agrees with the
  source, the inventory matches disk, and the mount is documented).
- **A preset/role**: load the machine skill `add-a-kit-agent-preset` — it carries the four places
  (profile declaration, orchestrator registry, analysis readOnly, docs/gates), the packed docs, the
  mount trap and the two-server proof.
- **A gate**: `scripts/check-*.mjs` and wire it into `make verify`; a gate must fail on a real
  defect (name the production change it catches) and pass on the current tree.
- **A case**: see §7.2; record one behaviour per case, prove it red on the wrong product, link it to
  the implementing task.
- **A skill**: write `.agents/skills/<name>/SKILL.md` with a name and a one-line description,
  and commit it with the project; the catalog re-reads it without a restart.

## 12. Fresh machine, upgrade, rollback

The normative steps live in `rules/DEPLOYMENT.md`: §2 fresh machine (`./install.sh`, then
`./start.sh`), §3 update (`git pull`, `node scripts/kit-update.mjs --check`, `--apply`,
restart), §4 rollback (find the commit, check it out, converge on it, prove `drift: null`), §5
the checks, §6 the rules you must not break, §7 the first-run checks, §8 troubleshooting. This
guide deliberately does not repeat them.

**`dsh web` is the one command.** The `dsh` on `PATH` is the kit's wrapper
(`scripts/dsh-wrapper.sh`, installed as `$DSH_HOME/bin/dsh`): it converges the machine when the
port is free, refuses to boot a stale profile when a server is already up, and `dsh web --restart`
stops, converges when the kit differs, and starts. A boot with the port free installs a pending
harness pin before it starts the harness, so a profile is never composed for a harness the machine
does not have. §3 of the procedure has the three paths and the log file.

