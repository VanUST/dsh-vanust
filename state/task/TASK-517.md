---
id: TASK-517
kind: task
title: "DEVOPS — собрать и установить плагины TASK-515 без перезапуска :3080"
status: done
revision: 7
createdAt: 2026-12-19T09:13:12.916Z
updatedAt: 2026-12-19T09:52:26.636Z
acceptance:
  - text: "Tarballs orchestrator и role-model пересобраны; --apply установил их; check и сверка файлов показывают исправления TASK-515 в установленном профиле; :3080 не перезапускался; названо, что требуется для вступления в силу и что не проверено."
    done: false
boardId: task-mxu79054-kwt3x0
chore: true
choreReason: "Упаковка и установка TASK-515 в профиль без перезапуска; не реализация требования."
nonScope: ["Не перезапускать :3080; не останавливать сервер; не менять код кроме упаковки; не менять docs, state, запись анализа, требования", "Не выводить секреты"]
owner:
  kind: agent
  label: DEVOPS
preset: devops
resultEvidence: ["pack-plugin orchestrator 0.1.153→0.1.154, sha256 2898d5b3…; role-model 0.1.18→0.1.19, sha256 b329afe6…; exit 0", "kit-update --apply → error refusing --apply: a dsh web server is running on this profile; exit 1", "kit-update --check --json → drift kit-changed, plan install-plugins cc-dsh-orchestrator-0.1.154.tgz, cc-dsh-role-model-0.1.19.tgz; exit 0", "Установленный профиль остался 0.1.153/0.1.18; :3080 не тронут, HTTP 401"]
resultSummary: "Плагины TASK-515 упакованы: orchestrator 0.1.153→0.1.154, role-model 0.1.18→0.1.19; маркеры исправления в tarballs есть. Установка не выполнена: kit-update --apply отказал из-за работающего :3080 (PID 2937023); сервер не останавливался."
role: DEVOPS
scope: [plugins/orchestrator/, plugins/role-model/, scripts/kit-update.mjs, profile/cordis.patch.yml]
---

Выполни упаковку и установку исправления TASK-515 БЕЗ перезапуска :3080: (1) node scripts/pack-plugin.mjs --dir plugins/orchestrator; (2) node scripts/pack-plugin.mjs --dir plugins/role-model; (3) node scripts/kit-update.mjs --apply; (4) проверь node scripts/kit-update.mjs --check --json и сверку установленных файлов с исходниками (orch-route.mjs, orch-delegate-phase-c.mjs, role-model.mjs, profile/cordis.patch.yml); назови новые версии tarballs/плагинов, хеши и расхождения. Не перезапускай :3080 и не выполняй никаких stop/start; только pack, apply, проверка. Если --apply затрагивает работающий профиль или требует остановки сервера, назови это и не обходи; верни команды, вывод, коды возврата и что не проверено.
