---
id: TASK-783
kind: task
title: "accept-task-shell: каталог-ссылка без прав администратора на Windows"
status: done
revision: 6
createdAt: 2026-12-05T18:48:36.206Z
updatedAt: 2026-12-05T19:08:34.840Z
boardId: task-mxarmtt1-pgds0m
chore: true
choreReason: "Наблюдённый на этой машине блокер приёмки: тест accept-task-shell падает с EPERM, потому что создаёт каталог через symlinkSync без fallback; без него сохранённый прогон кейса B-1 не может быть зелёным на Windows."
nonScope: ["plugins/taskboard и любой продуктовый код", "docs/cases/ — кейс не менять", "state/, .dsh/, установленный профиль"]
owner:
  kind: agent
  label: BACKEND
preset: backend
resultEvidence: ["До правки: node --test plugins/orchestrator/test/accept-task-shell.test.mjs → pass 1 fail 1, EPERM на symlink, exit 1", "После: node --test plugins/orchestrator/test/accept-task-shell.test.mjs → pass 2 fail 0 exit 0; повторный прогон тоже pass 2", "node docs/cases/drivers/t-live-board-gates.mjs → close-gates, batch-gate, accept-task-shell, portability все passed, failed [], exit 0; два прогона", "plugins/orchestrator/test/accept-task-shell.test.mjs: linkDir символьная ссылка → junction → копия, t.after удаляет временные каталоги"]
resultSummary: "Windows-блокер снят: тест accept-task-shell создаёт каталог-ссылку через junction, когда symlink запрещён, и убирает за собой; сохранённая команда кейса B-1 зелёная, четыре набора passed, exit 0."
role: BACKEND
scope: [plugins/orchestrator/test/accept-task-shell.test.mjs]
---

Убрать Windows-блокер приёмочного прогона: тест accept-task-shell должен создавать свой каталог-ссылку без прав администратора, чтобы сохранённая команда кейса B-1 давала зелёный прогон на этой машине.
