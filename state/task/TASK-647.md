---
id: TASK-647
kind: task
title: "Свести машину на orchestrator 0.1.100 / state-feed 0.1.16 / taskboard 0.1.108"
status: done
revision: 4
createdAt: 2026-12-02T13:08:30.536Z
updatedAt: 2026-12-02T13:09:12.756Z
boardId: task-mx6565tg-dz2tga
chore: true
choreReason: "Собраны orchestrator 0.1.100, state-feed 0.1.16 и taskboard 0.1.108; без сведения перезапуск не поднимет правки политики и схемы."
nonScope: ["перезапуск", "правки кода", "harness pin"]
owner:
  kind: agent
  label: DEVOPS
  sessionId: 9d916f31-5d64-49ef-b6cd-4d0af442efbf
preset: devops
resultEvidence: ["kit-update --apply --no-harness --no-tools → exit 0; plugins.verified 30/30; backup 20261202-160842", "node_modules: orchestrator 0.1.100, state-feed 0.1.16, taskboard 0.1.108; 30 пар спецификация↔версия: mismatches 0", "pnpm-lock: старых ссылок 0, новых по 5; все 60 file-ссылок существуют", "kit-update --check --json → drift null, plan [], harness 0.2.2-rc.5", "tar↔node_modules: differing 0 по всем трём"]
resultSummary: "Машина сведена на orchestrator 0.1.100, state-feed 0.1.16 и taskboard 0.1.108: архивы сверены, lockfile и package.json консистентны, kit-update --check чист. Перезапуск остаётся владельцу."
role: DEVOPS
scope: [profile/, plugins/]
sessions:
  - sessionId: 9d916f31-5d64-49ef-b6cd-4d0af442efbf
    label: DEVOPS
    role: DEVOPS
    status: sleeping
---

Свести машину на orchestrator 0.1.100, state-feed 0.1.16 и taskboard 0.1.108 без остановки сервера; доказать установленные версии и чистый --check.
