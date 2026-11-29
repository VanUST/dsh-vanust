---
id: TASK-552
kind: task
title: "Пересобрать test-cases и закоммитить батч"
status: active
revision: 2
createdAt: 2026-11-29T13:14:48.845Z
updatedAt: 2026-11-29T13:14:49.026Z
boardId: task-mx1v2pwh-vj5yhx
chore: true
choreReason: "Право case_update есть в исходниках и профиле, но пакет test-cases не пересобран: на сервере его нет. Плюс накопился батч правок."
nonScope: ["Не менять код по существу.", "Не трогать посторонние untracked файлы."]
owner:
  kind: agent
  label: BACKEND
  sessionId: 1a06a279-cddf-4378-8d2a-315c2b0f0aa4
preset: backend
role: BACKEND
scope: [packages/, plugins/test-cases/package.json, README.md, rules/DEPLOYMENT.md]
sessions:
  - sessionId: 1a06a279-cddf-4378-8d2a-315c2b0f0aa4
    label: BACKEND
    role: BACKEND
    status: active
---

Собери батч и доведи право case_update до сервера. Сделай: (1) подними test-cases до 0.1.47, пересобери пакет, удали прежний tgz; (2) приведи корневой README.md и rules/DEPLOYMENT.md к фактическому набору глаголов оркестратора; (3) прогони make verify и убедись, что check-portability проходит tarball:matches-source по test-cases; (4) закоммить всё незакоммиченное из работы ролей и запушь; (5) приложи план kit-update: что установлено и что встанет после перезапуска. Верни: версию и sha256 пакета, коды verify и push, коммит, план.
