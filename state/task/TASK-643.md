---
id: TASK-643
kind: task
title: "Свести машину на orchestrator 0.1.99 / taskboard 0.1.106"
status: done
revision: 6
createdAt: 2026-12-02T12:44:00.224Z
updatedAt: 2026-12-02T13:08:31.051Z
boardId: task-mx64anak-ruouw6
chore: true
choreReason: "Собраны orchestrator 0.1.99 и taskboard 0.1.106; без сведения перезапуск поднимет прежнюю композицию и живая проверка продолжения задачи будет ложной."
nonScope: ["перезапуск", "правки кода", "harness pin"]
owner:
  kind: agent
  label: DEVOPS
preset: devops
resultEvidence: ["kit-update --apply --no-harness --no-tools → exit 0; plugins.verified 30/30; backup 20261202-154414", "node_modules: orchestrator 0.1.99, taskboard 0.1.106; 30 пар спецификация↔версия: mismatches 0", "pnpm-lock: старых ссылок 0, новых по 5 на архив; все 60 file-ссылок существуют", "kit-update --check --json → drift null, plan [], harness 0.2.2-rc.5, server.running true", "tar↔node_modules: orchestrator 0.1.99 differing=0, taskboard 0.1.106 differing=0"]
resultSummary: "Машина сведена на orchestrator 0.1.99 и taskboard 0.1.106: архивы сверены, lockfile и package.json консистентны, kit-update --check чист. Перезапуск остаётся владельцу."
role: DEVOPS
scope: [profile/, plugins/]
---

Свести машину на orchestrator 0.1.99 и taskboard 0.1.106 без остановки сервера и доказать установленные версии и чистый --check.
