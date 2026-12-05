---
id: TASK-620
kind: task
title: "ORCH-POLICY-TRUTH Правдивая строка ROOT_POLICY про поле source"
status: done
revision: 6
createdAt: 2026-12-02T18:10:33.770Z
updatedAt: 2026-12-02T18:36:27.975Z
boardId: task-mx6fymac-oud6hx
chore: true
choreReason: "Строка ROOT_POLICY читается каждой сессией и после B1 врёт: поля source в схеме нет — оно есть. После перезапуска новый промпт должен быть правдивым."
nonScope: ["Другие правила и разделы ROOT_POLICY не переписывать: только ложное утверждение", "Другие плагины не перепаковывать", "make verify другие проверки не чинить"]
owner:
  kind: agent
  label: BACKEND
preset: backend
resultEvidence: ["git diff -U0 -- plugins/orchestrator/orchestrator.mjs: единственная строка 500, прежняя фраза «the record schema has no `source` field (FR4 …)» заменена на «the record carries the origin as `source: {by: owner|agent, quote?}` … `source_required` is reserved and never emitted (CT-REQUIREMENT)»", "pack-plugin --dir plugins/orchestrator → 0.1.101 → 0.1.102; tarball plugins/cc-dsh-orchestrator-0.1.102.tgz, sha256 58bdb841…; старый удалён", "tar -xzOf … package/orchestrator.mjs | grep -c 'source_required' → 1; grep -c 'has no `source` field' → 0 — в упакованном файле новая строка", "make verify → 20/20, [PASS] tarball:matches-source, exit 0", "node --test plugins/orchestrator/test/*.test.mjs → 83/84, красный только известный architect-consult-gate"]
resultSummary: "Ложное утверждение ROOT_POLICY исправлено: строка 500 теперь говорит, что поле `source {by, quote?}` существует и пишется, а не проверяется только правило дословной цитаты владельца (`source_required` зарезервирован и не выдаётся). Оркестратор перепакован 0.1.101 → 0.1.102 (tarball 58bdb841…), `make verify` 20/20 зелёный, в упакованном файле новая строка и нет старой. Применение и перезапуск — за владельцем через `start.sh`."
role: BACKEND
scope: [plugins/orchestrator/orchestrator.mjs, plugins/orchestrator/package.json, "plugins/cc-dsh-orchestrator-*.tgz"]
steps: ["Прочитать строку ROOT_POLICY про поле source и её контекст", "Заменить ложное утверждение на правдивое, коротко", "pack-plugin --dir plugins/orchestrator", "make verify — 20/20", "Привести цитаты до/после и версию tarball'а"]
stepsDone: 0
---

Убрать ложное утверждение из ROOT_POLICY и перепаковать оркестратор, чтобы после перезапуска промпт был правдивым.

Факт: `plugins/orchestrator/orchestrator.mjs` (около строки 500) утверждает, что в схеме записи анализа нет поля `source` (FR4 of requirement-or-task deferred). После B1 поле есть: `source: {by: owner|agent, quote?}`, реестр пишет `source: agent`, запись получает `{by, quote?}`. Непроверенным остаётся другое правило: что требование пишется только из дословной цитаты владельца — отказа `source_required` нет.

Что сделать:
1. Прочитать строку и её контекст; заменить ложное утверждение на правдивое и короткое: поле `source` существует и пишется; не проверяется требование дословной цитаты владельца (`source_required` зарезервирован, но не выдаётся). Никаких новых правил не вводить, длину раздела не раздувать (бюджет политики промпта).
2. Перепаковать плагин: `node scripts/pack-plugin.mjs --dir plugins/orchestrator`; записать новую версию и sha256 tarball'а.
3. `make verify` — ожидается 20/20 зелёный (tarball:matches-source снова должен сойтись на новой версии).
4. Ничего не применять и не перезапускать: применение сделает `start.sh` владельца.

Проверка, которую привести: цитата прежней и новой строки, `grep -n "source" plugins/orchestrator/orchestrator.mjs` вокруг правки, версия и sha256 tarball'а, вывод `make verify`.

Ответ: что было и что стало, версия tarball'а, вывод verify. Верни сводку и доказательства в задачу.
