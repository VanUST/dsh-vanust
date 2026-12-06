---
id: TASK-806
kind: task
title: "Снять ложную запись shell с TASK-800"
status: done
revision: 5
createdAt: 2026-12-05T20:20:36.442Z
updatedAt: 2026-12-05T20:30:33.556Z
boardId: task-mxauwnyk-dqwdal
chore: true
choreReason: "Закрытие TASK-800 упёрлось в product_shell_violation: plugins/project-state/package.json изменён пересборкой DEVOPS, а не тестировщиком; ложную запись снимает владелец зоны BACKEND штатным скриптом."
nonScope: ["Файлы дерева, docs/cases, state/ — не менять", "Сервер и профиль"]
owner:
  kind: agent
  label: BACKEND
preset: backend
resultEvidence: ["node scripts/accept-task.mjs --id task-mxauemd5-jetqht --resolve-shell ... → {\"ok\":true,\"id\":\"task-mxauemd5-jetqht\",\"status\":\"done\",\"runs\":[]}, exit 0", "Строка несёт shellResolution by backend, files [plugins/project-state/package.json]; резолюция объясняет пересборку DEVOPS task-mxaudvq2 и версию 0.1.51", "plugins/project-state/package.json не изменился: mtime 20:06:26Z, sha256 6B2DD720…"]
resultSummary: "Ложная запись product_shell_violation снята штатным accept-task как владельцем зоны plugins/: package.json изменён пересборкой DEVOPS (0.1.51), а не тестировщиком; TASK-800 закрыт."
role: BACKEND
---

Снять product_shell_violation с TASK-800 как владелец зоны plugins/: изменение plugins/project-state/package.json сделала пересборка DEVOPS (версия 0.1.51 совпадает с архивом), а не тестировщик. Закрыть строку штатным скриптом accept-task с резолюцией.
