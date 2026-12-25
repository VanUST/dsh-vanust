---
id: TASK-588
kind: task
title: "Собрать H13-пакеты и запушить изменения"
status: done
revision: 6
createdAt: 2026-12-21T13:46:11.834Z
updatedAt: 2026-12-24T10:30:27.092Z
acceptance:
  - text: "Новые tarball taskboard/orchestrator собраны с новыми версиями; тесты проходят; коммит и push выполнены, hash/remote/ветка названы; TMP_ARCH_OUTPUT.md не закоммичен; :3080 не перезапускался."
    done: false
  - text: "Статус git после push назван; что не проверено — перечислено."
    done: false
boardId: task-mxxbvqee-albb4z
chore: true
choreReason: "Пересборка изменённых H13-плагинов и отправка изменений в git по прямому запросу владельца."
nonScope: ["Не перезапускать :3080; не менять исходники/документы по существу; не выводить секреты/токены", "Не коммитить TMP_ARCH_OUTPUT.md и временные файлы"]
owner:
  kind: agent
  label: DEVOPS
  sessionId: 73106256-ec54-4241-ba79-77001953bdee
preset: devops
resultEvidence: ["Сообщение владельца 24.12.2026: «прими 89 задач - сделай задним числом. ручное живое наблюдение достаточное»"]
resultSummary: "Принято владельцем 24.12.2026 задним числом: владелец распорядился принять 89 незакрытых задач; отдельная проверка по этой задаче не перепроверялась."
role: DEVOPS
scope: [plugins/taskboard/package.json, plugins/orchestrator/package.json, "plugins/cc-dsh-taskboard-*.tgz", "plugins/cc-dsh-orchestrator-*.tgz", docs/ARCHITECTURE.md, docs/GUIDE.md, docs/TERMINOLOGY.md, docs/INDEX.md, HARNESS-PLAN.md, state/, profile/, rules/DEPLOYMENT.md, tools/, notes/]
sessions:
  - sessionId: 73106256-ec54-4241-ba79-77001953bdee
    label: DEVOPS
    role: DEVOPS
    status: sleeping
    createdAt: 2026-12-19T09:10:33.677Z
---

Собрать новые tarball'ы изменённых плагинов H13 из текущих исходников и запушить все изменения в git без перезапуска :3080: 1) прогнать тесты taskboard/orchestrator; 2) pack-plugin taskboard и orchestrator (версии поднимутся, чтобы установка не взяла старые файлы с теми же версиями); 3) git status/diff проверить, нет ли секретов/учётных данных; закоммитить все рабочие изменения, включая state/, docs/, profile/, plugins/, HARNESS-PLAN.md, notes/, tools/, case-файлы, но НЕ добавлять эфемерный TMP_ARCH_OUTPUT.md; 4) запушить в удалённую ветку; 5) вернуть ветку, remote, hash коммита, вывод push, статус git, новые версии/sha256 tarball и что не проверено. Не останавливать/перезапускать :3080; не менять исходники/документы/план/анализ; не выводить секреты.
