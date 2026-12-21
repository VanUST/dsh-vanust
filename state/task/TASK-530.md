---
id: TASK-530
kind: task
title: "H08 — пересобрать dist designmap перед упаковкой"
status: done
revision: 7
createdAt: 2026-12-19T11:01:23.041Z
updatedAt: 2026-12-19T11:10:41.290Z
acceptance:
  - text: "dist designmap пересобран и содержит overview и copy-docs; тесты designmap проходят; команды/вывод/коды и хеш названы."
    done: false
boardId: task-mxub43u4-mvbt5g
chore: true
choreReason: "Пересборка dist designmap для H08; не новая возможность."
nonScope: ["Не менять :3080, profile, state, docs, docs/cases, tarballs", "Не менять требования, решения, запись анализа; не выводить секреты"]
owner:
  kind: agent
  label: BACKEND
preset: backend
resultEvidence: ["npm run build:host → dist/index.mjs 92.3 KiB, exit 0", "grep -c overview/copy-docs → 9/3; sha256 6e5ba703…; tests 53/53 exit 0", "Установленный designmap 1.0.19; /tmp/h07-h08-install.log START 14:04:37, STOP_PID 3422159, PORT_CLOSED 14:04:40"]
resultSummary: "dist designmap пересобран штатной командой npm run build:host; в dist/index.mjs есть overview (9) и copy-docs (3); тесты designmap 53/53; tarball 1.0.19 содержит новый dist и установлен."
role: BACKEND
scope: [plugins/designmap/]
---

Пересобери dist плагина designmap штатной командой из plugins/designmap/package.json (scripts build и/или build:host; прочитай package.json): обнови plugins/designmap/dist/index.mjs (и иные артефакты сборки), проверь, что в dist есть overview и copy-docs, запусти тесты designmap; не меняй поведение H08, не трогай :3080, profile, state, docs, docs/cases, tarballs. Верни команды/вывод/коды, размер/хеш dist и что не проверено.
