---
id: TASK-614
kind: task
title: "Свести машину на tarball'ы наряда (без остановки сервера)"
status: done
revision: 5
createdAt: 2026-12-02T10:14:00.021Z
updatedAt: 2026-12-02T10:22:52.615Z
boardId: task-mx5yxqfx-p7atsg
chore: true
choreReason: "Сведение машины на уже собранные tarball'ы наряда: без него перезапуск снова поднимет старые версии плагинов."
nonScope: ["перезапуск сервера — владелец", "правки кита и профиля в дереве", "сессии и их логи", "harness pin и глобальный dsh"]
owner:
  kind: agent
  label: DEVOPS
preset: devops
resultEvidence: ["kit-update --apply --no-harness --no-tools --json --home /home/omega-luler/.dsh --kit /home/omega-luler/tasks/dsh-vanust → exit 0; plugins.verified 30/30; kit.state-written", "установлено и сверено в node_modules: orchestrator 0.1.93, delegation-brief 0.1.10, role-model 0.1.12, notify 1.1.4; lockfile без ссылок на старые архивы", "повторный --check --json: drift null, plan [], harness 0.2.2-rc.5, server.running true, exit 0", "живой сервер не тронут: pid 152369 (старт 13:11:53), GET / → HTTP 401; глобальный dsh 0.2.2-rc.5", "бэкап: ~/.dsh/.dsh-kit-backups/20261202-131505; cordis.patch.yml 45b47bea → 39e8a8d9"]
resultSummary: "Машина сведена на новые сборки без остановки сервера: установлены orchestrator 0.1.93, delegation-brief 0.1.10, role-model 0.1.12, notify 1.1.4; все 30 архивов сверены побайтно; повторный --check чистый. Сервер не тронут (pid 152369), новая композиция вступит после перезапуска владельцем."
role: DEVOPS
scope: [profile/, plugins/]
---

Свести живую машину на новые tarball'ы наряда без замены харнесса и без перезапуска. Владелец перезапустил сервер, но start.sh при неинтерактивном stdin пропустил обновление: установленный профиль пинит orchestrator 0.1.89, delegation-brief 0.1.8, role-model 0.1.11, а в дереве готовы 0.1.93/0.1.10/0.1.12. Пин харнесса (0.2.2-rc.5) не менялся, поэтому гейт замены харнесса не блокирует. Нужно: --apply --no-harness --no-tools, затем доказать установленные версии и отсутствие расхождения.
