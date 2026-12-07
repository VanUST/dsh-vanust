---
id: TASK-560
kind: task
title: "Батч: возврат доказательства и заголовки"
status: done
revision: 5
createdAt: 2026-11-29T16:45:26.049Z
updatedAt: 2026-11-29T17:08:46.246Z
boardId: task-mx22lkns-y8s7d2
chore: true
choreReason: "Возврат упавшего доказательства и полные заголовки готовы, но пакеты не пересобраны: make verify красный, живой сервер на старых бандлах."
nonScope: ["Не менять код по существу.", "Не трогать посторонние untracked файлы."]
owner:
  kind: agent
  label: DEVOPS
preset: devops
resultEvidence: ["Коммит b2cac2d (22 файла, +564/−63), push db2313c..b2cac2d, локальное и удалённое совпадают.", "project-state 0.1.28 → 0.1.29 (afbc19bf…), panel 0.1.58 → 0.1.59 (4a671323…); tarball:matches-source PASS по обоим; прежние tgz удалены.", "Виды перегенерированы: 22 требования в «Требования без доказательства», initiativesWithOpenWork 31 → 35, plan.yaml 3689 → 3635 B, index.json initiatives[] = 58.", "make verify exit 0 до и после коммита.", "analysis-before-decomposition-proof 129/130 — то же падение воспроизведено на родителе db2313c в отдельном worktree, значит не регрессия этого батча."]
resultSummary: "Батч возврата доказательства собран и запушен (b2cac2d): 22 требования вернулись в обзор, 4 инициативы снова в работе, оба пакета пересобраны, verify зелёный."
role: DEVOPS
scope: [packages/, plugins/project-state/package.json, plugins/project-state-panel/package.json, state/views/]
---

Собери и закоммить батч возврата доказательства. Сделай: (1) подними версии project-state и project-state-panel, пересобери пакеты, удали прежние tgz; (2) перегенерируй виды командой состояния и приложи числа: сколько требований попало в «Требования без доказательства», сколько инициатив вернулось в работу, размер plan.yaml; (3) make verify до и после коммита; (4) коммит и push; (5) скажи, падает ли scripts/analysis-before-decomposition-proof.mjs и падал ли на HEAD без правки; (6) приложи план kit-update. Верни: версии и sha256, числа по видам, коды verify и push, коммит, план, статус того падения.
