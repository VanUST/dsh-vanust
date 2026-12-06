---
id: TASK-793
kind: task
title: "Кейс B-1: поверхность каталогов после перезапуска"
status: done
revision: 9
createdAt: 2026-12-05T19:22:14.725Z
updatedAt: 2026-12-05T20:06:26.226Z
acceptance:
  - text: "case_update принят: в surfaceFiles шесть каталогов компонентов, у каждого непустой sha256 (64 hex)"
    done: false
  - text: "case_run кейса B-1 → exit 0, runId назван; кейс снова verified"
    done: false
  - text: "case_get показывает последний прогон на C:\\dsh-kit и обновлённую поверхность"
    done: false
  - text: "Если хеш любого каталога пуст — остановиться, кейс не запускать и назвать расхождение сборки"
    done: false
boardId: task-mxasu7fh-giws7f
nonScope: ["plugins/, tests/, state/ — только чтение", "Другие кейсы и драйвер не менять"]
owner:
  kind: agent
  label: TESTER
preset: tester
reqId: REQ-016
reqIds: [REQ-016]
resultEvidence: ["case_update rev 6 → 7: шесть каталогов компонентов, все sha256 64 hex; plugins/analysis/ 83d86f03…, plugins/project-state/ c035322c…", "case_run: runId mxat68qe-9k3qw-1, exit 0, 4/4 checks, cwd C:\\dsh-kit, durationMs 3052", "case_get: status verified, revision 8, lastVerified.cwd C:\\dsh-kit; хеши поверхности в записи равны хешам прогона", "Сборка: @cc/dsh-test-cases 0.1.62, профиль file:...0.1.62.tgz; установленный lib/schema.mjs = исходный e5d5459f…"]
resultSummary: "Поверхность кейса B-1 переведена на шесть каталогов компонентов; все хеши непустые, кейс заново измерен зелёным прогоном на C:\\dsh-kit (runId mxat68qe-9k3qw-1, exit 0, 4/4) и снова verified. Правка store.mjs или lib/views.mjs теперь делает кейс устаревшим."
role: TESTER
scope: [docs/cases/b-1-doska-zakryvaet-zadachu-po-obyavlennym-pravilam-chetyre.json]
---

После того как dsh web запустится на сборке test-cases 0.1.62, обновить поверхность кейса B-1 на каталоги компонентов (plugins/taskboard/, plugins/test-cases/, plugins/orchestrator/, plugins/analysis/, plugins/project-state/, scripts/) и заново измерить кейс зелёным прогоном.
