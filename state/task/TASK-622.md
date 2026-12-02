---
id: TASK-622
kind: task
title: "Свести машину на role-model 0.1.14 / orchestrator 0.1.94 (без перезапуска)"
status: done
revision: 5
createdAt: 2026-12-02T10:39:28.557Z
updatedAt: 2026-12-02T12:07:13.519Z
boardId: task-mx5zuhrx-5er2by
nonScope: ["перезапуск сервера — владелец", "правки кода и профиля в дереве", "harness pin"]
owner:
  kind: agent
  label: DEVOPS
preset: devops
reqIds: [REQ-329, REQ-330]
resultEvidence: ["kit-update --apply --no-harness --no-tools --json --home /home/omega-luler/.dsh --kit /home/omega-luler/tasks/dsh-vanust → exit 0; plugins.verified 30/30; kit.applied restart=required", "node_modules: orchestrator 0.1.94, role-model 0.1.14; package.json — 30 зависимостей, отсутствующих файлов 0; lockfile без 0.1.93/0.1.12, все 60 file-ссылок существуют", "kit-update --check --json → drift null, plan [], harness 0.2.2-rc.5, server.running true", "живой процесс не тронут: pid 161576, старт 13:20:32, GET / → HTTP 401", "независимая сверка tar↔node_modules: orchestrator differing=0 missing=0, role-model differing=0 missing=0"]
resultSummary: "Машина сведена на перепакованные tarball'ы без остановки сервера: role-model 0.1.14, orchestrator 0.1.94, все 30 архивов сверены, lockfile и package.json профиля консистентны, kit-update --check чист. Живой сервер не тронут; новая композиция вступит после перезапуска владельцем."
role: DEVOPS
scope: [profile/, plugins/]
---

Перевести живую машину на перепакованные tarball'ы (role-model 0.1.14, orchestrator 0.1.94) без остановки сервера, потому что установленный профиль сейчас ссылается на удалённые файлы 0.1.12/0.1.93 и любой следующий запуск упадёт на pnpm install. Доказать: package.json пинит существующие файлы, node_modules содержит 0.1.14 и 0.1.94, lockfile без старых ссылок, kit-update --check чист. Перезапуск оставить владельцу.
