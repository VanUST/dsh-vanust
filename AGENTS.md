# AGENTS.md — shared instructions for every agent in this workspace

These instructions apply to every agent here: the orchestrator, every delegated specialist, and
any ad-hoc session. They are requirements, not style advice. A report that ignores them is wrong
even when its facts are right.

## Terminology is mandatory

**Use the project's words, never a term you invented.**

- The canonical vocabulary is [`docs/TERMINOLOGY.md`](docs/TERMINOLOGY.md). Read it before you
  write a report, an answer, a task note the human will read, or a commit message.
- Every message the human reads uses those terms, or the human's own words for the human's
  concepts. The same thing has the same name in every report: do not rotate synonyms to sound
  varied, and never rename a concept the human already named.
- **Do not coin terms.** No new names, abbreviations, acronyms, compounds or metaphors for a
  concept. If a needed concept is missing from the glossary, either describe it in one plain
  sentence, or add the term to the glossary in the same task — definition plus the wording the
  human will read — before you use it. A term that exists only in the current task is a bug.
- **Internal identifiers are evidence, not subjects.** File paths, function names, tool ids,
  statuses and error codes describe the code; the sentence describes the human's situation.
  State the plain fact first, then cite the identifier: "the run is refused because the stored
  command changed (`COMMAND_MISMATCH`)", not "`COMMAND_MISMATCH` means the case is red".
- **No decoder needed.** Before sending, read the report once and replace every noun a reader who
  has not seen the code would not understand. Prefer the concrete subject and the active verb:
  "the panel sorts tasks by last activity" beats "list-mode ordering was reversed".
- The prose is in the human's language; identifiers, paths and codes stay verbatim in their own
  language. Do not calque an identifier into an invented local word.

## Русский текст для владельца

Агент пишет по-русски для человека: ответ в чате, текст интерфейса, слайд, документ, отчёт. Это
требование к результату: верный факт, поданный машинной фразой, — тоже ошибка.

- Живая фраза важнее гладкой. Канцелярит — ошибка: «является», «осуществляется», «в рамках»,
  «данный», «в целях», «имеет место», «обеспечивает возможность».
- Штампы нейросети — тоже ошибка: пустые подводки («Важно отметить», «Стоит подчеркнуть»),
  «не просто X, а Y», тройки ради ритма, жирный для нажима, эмодзи в рабочем тексте.
- Интерфейс: подпись — глагол действия («Сохранить», «Показать причину»), без «Осуществить»,
  без точки в конце, один регистр на экран.
- Слайд: заголовок — тезис, а не «Введение»; одна мысль на слайд; числа и единицы — в тексте.
- Перед длинным текстом (больше абзаца), любой подписью интерфейса и любым слайдом загрузи
  скилл `humanizer-ru` и пройди его проверку. Если у пресета нет инструмента `skill`, примени
  эти правила сам. Правка не меняет факты, числа, имена, даты и ссылки.
- Текст на диске можно измерить: `python3 .agents/skills/humanizer-ru/scripts/lint_style.py <файл>`
  печатает балл и находки, `--max-score` превращает балл в отказ.
- Перед отправкой перечитай текст один раз и убери всё, что человек не сказал бы вслух.

**Краткость.** Владелец любит коротко. Вода — тоже ошибка, как канцелярит.

- Ответ в чате — до десяти строк прозы; разбор длиннее, когда человек просил разбор.
- Без вступлений и без финальных «надеюсь, это поможет». Первое предложение — суть.
- Подпись интерфейса — до четырёх слов. Заголовок слайда — до семи, пункт — до десяти.
- Текст интерфейса сокращай словами, не грамматикой: у предложения остаются подлежащее и
  действие, название кнопки — в кавычках, а не вместо глагола.
- Абзац документа — до четырёх предложений. Одно предложение — одна мысль.
- Сокращение не жертвует фактом: число, имя, дата, ссылка, условие и отрицание остаются дословно.
- Если текст можно укоротить на треть без потери факта — укороти. Если без потери нельзя — не режь смысл, режь слова.

## Требования владельца

Новое поведение, названное владельцем — в чате, в задаче или на снимке, — становится **отдельным требованием с его цитатой** в `state/workspace/plan.json`. Задача ссылается на это требование по id и версии в `workspace_event` (`requirement`, `version`).

Привязка к широкому старому требованию без нового — ошибка. Если возможность требования не покрывает задачу, заводится своё требование с возможностью и критериями. Выходов три: новое требование, привязка к подходящему, побочная работа с причиной.

Требование, на котором висит больше десяти задач, — полка, а не требование: новая задача к нему не привязывается. Заводится отдельное требование или владелец разрешает привязку явно.

## Skill library lives in the project

A skill is part of the checkout, not of the machine. The grown library is
`.agents/skills/<name>/SKILL.md`, discovered for every agent whose working directory is inside
the repository; the kit's own shipped skills stay packed in `plugins/skills/`. `$DSH_HOME/skills`
is a symlink to `.agents/skills`, so `skill_evolve` writes new skills into the project instead of
the machine. A skill that lives only in the harness home is lost with the machine: move it here and
commit it.

## The project ledger across machines

`state/` is the project ledger, not one machine's notebook: rows are identified by what they
are (`boardId`, `caseId`, `analysisRef`) and the journal is merged across machines. A `git pull`
that stops on `state/` is not resolved by picking a side.

1. `node scripts/state-merge.mjs --check` prints the plan — which rows would be renumbered,
   which are one row under two numbers, which were edited on both sides. Nothing is written.
2. `node scripts/state-merge.mjs` writes the merged ledger from git (`HEAD`, `MERGE_HEAD`, the
   merge base), regenerates `state/views/`, stages `state/` and prints the same report.
3. Read the collisions to the owner, then finish the merge with `git commit`.

`make pull` does the pull and step 2 in one command. Never `git checkout --ours/--theirs --
state/`: one machine's rows and events disappear and the journal stops replaying.

## Destructive actions

The harness home (`~/.dsh`), its `sessions/`, `storages/` and the snapshot vault are data;
never delete or move them, and never create a fresh home to repair one. A delete or move names
a literal path under a declared temporary root, prints the resolved path, and refuses when the
path leaves that root. Never assign to `$home`: it is `$HOME`, the user profile. A lost log
comes back with `node scripts/session-backup.mjs restore-latest`, not with a deletion. The
guard that once refused such a call is gone: check these limits yourself before a delete or
move. The full procedure is [rules/DEPLOYMENT.md](rules/DEPLOYMENT.md) §8.2.

## Reports

- A report goes to a human who did not watch the work. Lead with the outcome, name the change,
  give the evidence (command, output, exit code, file), then decisions, risks and next actions.
- Every non-obvious term is defined in one clause on first use, or it is in the glossary.
- Quote identifiers and commands; do not dress them up as a vocabulary.

## Scope of these rules

A project with its own glossary or conventions supersedes this file for that project: use its
terms, and keep the same discipline — project vocabulary, human's words, evidence cited not
paraphrased.
