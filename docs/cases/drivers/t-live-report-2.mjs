/* Update reports/t-live/README.md with the live restart 20:28 and the B2/B3 evidence. */
import { readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
const root = resolve(fileURLToPath(new URL('../../../', import.meta.url)))
const path = join(root, 'reports', 't-live', 'README.md')
let text = readFileSync(path, 'utf8')

text = text.replace(
  'Дата: 2026-12-02 (Europe/Moscow). Живой сервер: 127.0.0.1:3080, PID 146700.',
  'Дата: 2026-12-02 (Europe/Moscow). Живой сервер: 127.0.0.1:3080, PID 184855 (перезапуск 20:28; первая приёмка — PID 146700).'
)

const live = `## Живая сборка после перезапуска 2026-12-02T20:28

| Проверка | Результат | Доказательство |
|---|---|---|
| \`/\` | **401** | curl на 127.0.0.1:3080 |
| \`node scripts/kit-update.mjs --check --json\` | \`drift: null\`, \`applied: []\`, \`plan: []\` | вывод 20:30Z |
| kit-state | profileHash \`3b27d88a951b91bc809e22ee616a7b8c84dda39e0b1ecc68865ae5dd59e52ee1\`, appliedAt \`2026-12-02T20:28:59.742Z\`, appliedHead \`b462f00e869b1ab3dd5cba4bb13f20c2a4e22ce1\`, harness \`0.2.2-rc.5\` | \`/home/omega-luler/.dsh/.dsh-kit-state.json\` |
| событие \`start\` | seq 377, pid 184855, startedAt \`2026-12-02T20:28:59.000Z\`, profileHash \`3b27d88a…\`, **plugins: 29 записей**, pluginsSource \`launcher\` | \`state/events.jsonl\` |
| процесс загрузил профиль | \`DSH_LOADED_PROFILE_HASH=3b27d88a…\` — совпадает с kit-state | \`/proc/184855/environ\` |
| \`state/views/index.json\` | \`drift.status: in-sync\`, \`count: 0\`, \`unmeasured: []\`, running=installed, 29 плагинов | проекция |
| \`state/views/snapshot.md\` | \`- DRIFT: in-sync (0 changes)\` | проекция |
| панель в событии | \`@cc/dsh-project-state-panel: 0.1.78\` | событие 377 |
| версии в событии | analysis 0.1.26, project-state 0.1.37, state-feed 0.1.21, taskboard 0.1.109, orchestrator 0.1.102 | событие 377 |

Вывод: живой сервер после перезапуска несёт **измеренный состав** (29 плагинов от запускатора),
проекция \`in-sync\` с нулём, панель 0.1.78. B2 закрывается по живому доказательству; таблица ниже —
состояние первой приёмки (seq 255, \`behind 29\`) и оставлена как историческое.

## B2 live evidence (restart 20:28)

Кейс \`zhivoy-start-neset-izmerennyy-sostav-proektsiya-in-sync\` (\`docs/cases/drivers/t-live-b2.mjs\`):
- green \`mx6l3el0-k6x0u-1\`, cwd рабочего дерева, exit 0; metrics \`plugins=29\`, \`inSync=1\`, \`count=0\`; verified.
- wrong-product red \`mx6l2tb9-nn7e2-1\`, cwd \`/tmp/b2-wrong-product\` (git checkout \`fe08a3c\`, state seq 333), exit 1; цитата
  \`FAIL: the last start event seq 333 carries plugins=null and pluginsSource=null; the launcher did not measure the composition\`.
- негативный контроль \`b2-plugins-null\` (ручной прогон драйвера на живой проекции), exit 1.
- \`case_gate\` B2: \`ok=false\`; блокеры — два кейса исполнителя \`running-build-drift-the-server-records-what-it-loaded-and-th\` и
  \`the-launcher-copy-is-installed-by-kit-update-and-install-sh\` (\`CASE_NOT_ACCEPTANCE\`); кейс приёмки verified.
  Живое поведение доказано; закрытие B2 — за оркестратором (снять кейсы исполнителя с задачи или принять уровень \`case\`).

`;

text = text.replace('## Сборка\n', live + '## Сборка (первая приёмка 19:14–19:25; историческое)\n')

text = text.replace(
  '- **B2:** нельзя: событие старта seq 255 несёт plugins:{}, drift behind (29); unit-тест B2 зелёный (5 pass), но он не доказывает живой запуск.',
  '- **B2:** можно закрывать по живому доказательству: start seq 377 несёт profileHash 3b27d88a…, 29 плагинов, pluginsSource launcher; index.drift in-sync, count 0; snapshot «- DRIFT: in-sync (0 changes)». Кейс приёмки `zhivoy-start-neset-izmerennyy-sostav-proektsiya-in-sync` verified: green `mx6l3el0-k6x0u-1`, wrong-product red `mx6l2tb9-nn7e2-1` (cwd `/tmp/b2-wrong-product`, head fe08a3c, seq 333: plugins null). `case_gate` B2 не ok из-за двух кейсов исполнителя (`CASE_NOT_ACCEPTANCE`) — процессный блокер, не живое поведение; оркестратор может снять их с задачи или принять уровень `case`.'
)

text = text.replace(
  '- **B3:** браузерная проверка выполнена на втором экземпляре 0.1.74 (`127.0.0.1:3081`, копии дерева и дома): 35 из 37 проверок прошли, включая все названные владельцем дефекты, axe 0, клавиатуру и 390 px; **не прошли только фильтры статуса и веса** (их нет в панели 0.1.74). Поэтому B3 закрывается только если владелец принимает виды All/Only debt/Deferred/Needs owner как фильтр статуса, а вес — только в карточке. Живой 3080 всё ещё несёт 0.1.73 — после D1 проверить там же.',
  '- **B3:** владелец принял вид 0.1.78 («нормально, сойдет»); живой 3080 после перезапуска несёт `@cc/dsh-project-state-panel` 0.1.78 (событие start seq 377). Единственное браузерное измерение — 0.1.74 на копии: 35 из 37, все названные владельцем дефекты исправлены; фильтры статуса и веса в 0.1.74 отсутствовали, по отчёту реализации 0.1.75–0.1.77 они восстановлены. Кейс `panel-0-1-74-izmerena-v-brauzere-vid-0-1-78-prinyat-vladelts` — документированный, с причиной: живой 3080 закрыт launch-токеном, 0.1.78 в браузере не измерен. B3 закрывается по решению владельца и документированному кейсу; 0.1.78 повторно измерить, когда откроется токен.'
)

text = text.replace(
  `- **Что осталось по B3:** фильтры статуса и веса в панели 0.1.74 отсутствуют (есть только
  All/Only debt/Deferred/Needs owner, поиск и порядок); живой 3080 всё ещё на 0.1.73, поэтому
  после D1 панель нужно принять там же. Скриншоты и 37 проверок — в разделе «Панель B3 на 0.1.74».`,
  `- **Что осталось по B3:** 0.1.78 в браузере не измерен (живой 3080 закрыт launch-токеном);
  0.1.74 измерена на копии (35/37), её два FAIL — фильтры статуса и веса — по отчёту реализации
  закрыты в 0.1.75–0.1.77. Документированный кейс \`panel-0-1-74-izmerena-v-brauzere-vid-0-1-78-prinyat-vladelts\`;
  скриншоты и 37 проверок — в разделе «Панель B3 на 0.1.74».`
)

text = text.replace(
  `Осталось: **фильтры статуса и веса** из п.1 B3; живой 3080 всё ещё на 0.1.73 — после D1 повторить
этот же драйвер на нём.`,
  `Осталось: 0.1.78 в браузере не измерен (живой 3080 закрыт launch-токеном); 0.1.74 — единственное
измерение, её два FAIL относятся к 0.1.74, в 0.1.78 фильтры восстановлены по отчёту реализации.
Скриншоты: \`panel-requirements.png\`, \`panel-card.png\`, \`panel-evidence.png\`, \`panel-plan.png\`,
\`panel-board.png\`, \`panel-390.png\`, \`panel-empty.png\`, \`panel-deferred-card.png\`.`
)

writeFileSync(path, text)
console.log('updated', path)
