---
id: TASK-638
kind: task
title: "Свести машину на собранные tarball'ы (без перезапуска)"
status: done
revision: 6
createdAt: 2026-12-02T12:07:12.518Z
updatedAt: 2026-12-02T12:44:01.188Z
boardId: task-mx62zbvq-l5if9w
chore: true
choreReason: "Новые tarball'ы собраны в дереве, но на машине установлены прежние версии; без сведения перезапуск поднимет старую композицию."
nonScope: ["перезапуск сервера", "правки кода и профиля", "harness pin"]
owner:
  kind: agent
  label: DEVOPS
preset: devops
resultEvidence: ["kit-update --apply --no-harness --no-tools → exit 0; plugins.verified 30/30; backup 20261202-150735", "node_modules: analysis 0.1.25, orchestrator 0.1.98, project-state 0.1.35, project-state-panel 0.1.68, taskboard 0.1.104, role-model 0.1.14, state-feed 0.1.15; mismatches 0", "pnpm-lock: старых ссылок 0, новых по 5 на архив; все 60 file-ссылок существуют", "kit-update --check --json → drift null, plan [], harness 0.2.2-rc.5, server.running true", "независимая сверка tar↔node_modules: differing 0, missing 0 по всем шести плагинам"]
resultSummary: "Машина сведена на собранные tarball'ы: analysis 0.1.25, orchestrator 0.1.98, project-state 0.1.35, project-state-panel 0.1.68, taskboard 0.1.104, role-model 0.1.14, state-feed 0.1.15; все 30 архивов сверены, lockfile и package.json консистентны, kit-update --check чист. Перезапуск остаётся владельцу."
role: DEVOPS
scope: [profile/, plugins/]
---

Свести машину на собранные tarball'ы без остановки сервера: analysis 0.1.25, orchestrator 0.1.98, project-state 0.1.35, taskboard 0.1.104, role-model 0.1.14, state-feed 0.1.15. Доказать: package.json пинит существующие файлы, node_modules содержит новые версии, lockfile консистентен, kit-update --check чист. Перезапуск оставить владельцу.
