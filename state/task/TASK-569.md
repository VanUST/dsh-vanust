---
id: TASK-569
kind: task
title: "Финальный батч: стадии, связь требований, предупреждение"
status: done
revision: 5
createdAt: 2026-11-29T17:08:45.908Z
updatedAt: 2026-11-29T17:13:57.569Z
boardId: task-mx23fku7-9gzod1
chore: true
choreReason: "Финальный батч: три плагина изменены, пакеты не пересобраны, make verify красный на tarball:matches-source."
nonScope: ["Не менять код по существу.", "Не трогать посторонние untracked файлы."]
owner:
  kind: agent
  label: DEVOPS
preset: devops
resultEvidence: ["Коммит 05aca87 (42 файла, +922/−115), push b2cac2d..05aca87, локальное и удалённое совпадают.", "Пакеты: project-state 0.1.30 (98aaac78…), panel 0.1.60 (ed570373…), analysis 0.1.22 (c130ed17…); tarball:matches-source PASS по всем трём.", "Виды перегенерированы (seq 4215): стадии done 202, rejected 88, proposed 14; initiativesWithOpenWork 34; plan.yaml 3333 B; no-evidence 22; index initiatives[] 58.", "make verify exit 0 до и после коммита.", "kit-update план: analysis 0.1.22, project-state 0.1.30, project-state-panel 0.1.60; установлены 0.1.21 / 0.1.28 / 0.1.57.", "analysis-before-decomposition-proof 129/130 — то же падение, что и раньше, к батчу не относится."]
resultSummary: "Финальный батч собран и запушен (05aca87): три пакета подняты, виды перегенерированы, verify зелёный до и после коммита; остался перезапуск владельца."
role: DEVOPS
scope: [packages/, plugins/project-state/package.json, plugins/project-state-panel/package.json, plugins/analysis/package.json, state/views/]
---

Собери финальный батч. Сделай: (1) подними версии project-state, project-state-panel и analysis, пересобери три пакета, удали прежние tgz; (2) перегенерируй виды и приложи числа по стадиям и по инициативам с работой; (3) прогони make verify до и после коммита, приложи check-portability; (4) закоммить и запушь; (5) приложи план kit-update и отдельно скажи статус scripts/analysis-before-decomposition-proof.mjs. Верни: версии и sha256, числа по видам, коды verify и push, коммит, план.
