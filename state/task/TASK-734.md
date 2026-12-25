---
id: TASK-734
kind: task
title: "DEVOPS — установить свежую панель и профиль H12 без перезапуска"
status: done
revision: 8
createdAt: 2026-12-24T10:01:16.400Z
updatedAt: 2026-12-24T11:09:05.212Z
acceptance:
  - text: "Названы версии/tarball/sha, проверки профиля и загрузки, состояние :3080 и когда перезагрузить."
    done: false
boardId: task-my1e60rd-yxtb5w
chore: true
choreReason: "Установка свежей панели и профиля для R-H32/R-H47; без перезапуска."
nonScope: ["Не перезапускать :3080; не менять state/analysis/docs и ядро DSH", "Не выводить секреты"]
owner:
  kind: agent
  label: DEVOPS
preset: devops
reqIds: [R-H32, R-H47]
resultEvidence: ["Сообщение владельца 24.12.2026: «прими 89 задач - сделай задним числом. ручное живое наблюдение достаточное»", "Владелец: «ручное живое наблюдение достаточное»", "R-H46/R-H47 доказаны кейсами my1fffgd-m72yz-1, my1ffjms-bzrs8-1"]
resultSummary: "Принято владельцем 24.12.2026 задним числом: владелец распорядился принять 89 незакрытых задач; ручное живое наблюдение признано достаточным; отдельная проверка по этой задаче не перепроверялась."
role: DEVOPS
scope: [/home/iustimov/.npm/dsh/profiles/web/, plugins/project-state-panel/, profile/cordis.patch.yml]
---

Упаковать и установить project-state-panel из рабочего дерева (owner-status R-H32, client.js пересобран; version bump) и синхронизировать установленный профиль /home/iustimov/.npm/dsh/profiles/web/cordis.patch.yml с последними правками: architect имеет skill-filesystem/tool-skill/tool-ask-user и allow skill/ask_user_question; preset-orchestrator и allow-list orchestrator тоже сохраняют skill/ask_user_question (старые чаты); default architect; role-model orchestrator; route Astra xhigh fallback qwen4-max high; analysis_upsert, case_repin, task_wait архитектору. Не перезаписывать профиль целиком; проверить эффективный профиль и загрузку через runProfile/prepareProfile, check-preset-configs/tool-families-proof/tool-surface-proof/role-table, новая панель версия. Не перезапускать :3080; проверить PID/HTTP снаружи; не менять state/analysis/docs и ядро DSH; не выводить секреты. Вернуть версии/tarball/sha, команды/вывод/коды, состояние :3080 и когда перезагрузить.
