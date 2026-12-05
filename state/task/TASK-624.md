---
id: TASK-624
kind: task
title: "D1-VERIFY Какой процесс и сборка реально на :3080 после сведения"
status: done
revision: 6
createdAt: 2026-12-02T18:32:10.717Z
updatedAt: 2026-12-02T19:27:38.635Z
boardId: task-mx6gqeyz-kmw7i1
chore: true
choreReason: "После сведения 21:30 не появилось событие старта и drift; надо установить, какой процесс и какая сборка реально обслуживают порт, и закрыть разрыв."
nonScope: ["Сервер не останавливать без явного вывода диагностики", "Продуктовый код не менять"]
owner:
  kind: agent
  label: DEVOPS
preset: devops
resultEvidence: ["reports/d1/VERIFY.md + verify-state.txt, verify-probe.txt, probe-statefeed.mjs", "ss -ltnp: 127.0.0.1:3080 держит PID 129334, старт Wed Dec 2 21:30:42, node …/dsh/lib/bin.js web --port 3080, cwd /home/omega-luler/tasks/dsh-vanust, DSH_HOME=/home/omega-luler/.dsh", "Сборка новая: 0.1.26 / 0.1.109 / 0.1.36 / 0.1.17 / 0.1.69 / 0.1.102; .dsh-kit-state.json appliedAt=18:30:48.166Z, profileHash 45bc3652… равен DSH_LOADED_PROFILE_HASH", "index.json: drift есть (generatedAt 18:32:20Z), status \"unknown\", count null, running null, installed.appliedAt 18:30:48Z; snapshot.md: - DRIFT: unknown", "Причина: plugins/state-feed/index.mjs:118-120 — if (String(argv[0]) !== 'web') return; приложение получает ['--port','3080']: @deepseek-ai/dsh/lib/bin-CwxESKe-.js:128 переписывает ['web','--port','3080'] → ['--profile','web','--port','3080']", "Проверка в процессе: ['--port','3080'] → recordStart не вызван; ['web','--port','3080'] → вызван (profileHash 45bc3652…)", "tests/b2/drift.test.mjs:102 отдаёт ['web','--port','3080'] — тест закрепляет неверную форму и потому зелёный"]
resultSummary: "Установлено: на :3080 работает новый процесс PID 129334 со сборкой волны 1, сведение прошло, отпечаток запуска равен установленному. Но событие start не пишется: state-feed 0.1.17 проверяет argv[0] === 'web', а харнесс переписывает аргументы и приложение получает ['--port','3080'] — гейт срабатывает раньше записи. Поэтому проекция честно говорит drift: unknown при совпадающем отпечатке. Тест B2 закрепляет неверную форму аргументов и потому зелёный. Нужен фикс state-feed и перепаковка, а не ещё один перезапуск."
role: DEVOPS
scope: [reports/d1/]
steps: ["PID и владелец порта, время старта, cwd и DSH_HOME", "Версии шести пакетов в установленном профиле", "Событие start и drift в проекциях", "Причина и одна команда владельцу"]
stepsDone: 0
---

Установить, что сейчас обслуживает :3080 после сведения в 21:30, и почему нет события старта.

Командами:
1. `ss -ltnp` (или `lsof -i :3080`) — PID, слушающий порт; `ps -o pid,lstart,cmd`; cwd и DSH_HOME из `/proc/<pid>/environ`.
2. Версии пакетов, загруженных этим процессом: `<home>/profiles/web/node_modules` по шести плагинам; ожидаются 0.1.26 / 0.1.109 / 0.1.36 / 0.1.17 / 0.1.69 / 0.1.102.
3. Есть ли в `state/events.jsonl` событие `start` и когда; есть ли `drift` в `state/views/index.json` и строка `- DRIFT:` в `snapshot.md`.
4. Если порт слушает процесс, запущенный до 21:30 (старая сборка) — назвать, почему `--restart` его не заменил, и дать одну точную команду владельцу. Если процесс новый — объяснить, почему state-feed не написал событие старта (модуль загружен? ошибка в логе?).

Ничего не останавливать без явного вывода: только диагностика. Ответ: «порт слушает PID …, запущен …, сборка …; событие старта …; причина …; команда владельцу …». Верни сводку и доказательства в задачу.
