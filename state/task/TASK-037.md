---
id: TASK-037
kind: task
title: "B-FIX-CORE Разобрать изменение core.mjs после сессии тестировщика"
status: done
revision: 5
createdAt: 2026-12-02T21:32:56.167Z
updatedAt: 2026-12-02T21:33:34.699Z
boardId: task-mx6n6vd9-2g4k50
chore: true
choreReason: "Тестировщик оставил изменённым продуктовый файл plugins/project-state/lib/core.mjs; из-за этого приёмка T-LIVE не закрывается, нужно решение владельца кода."
nonScope: ["Другие файлы не трогать", "Сервер не перезапускать"]
owner:
  kind: agent
  label: BACKEND
  sessionId: 7f70a59e-c738-43ad-b269-50da65f3534b
preset: backend
resultEvidence: ["git status --short plugins/project-state/lib/core.mjs → M; git diff --stat → 1 file changed, 189 insertions(+), 3 deletions(-)", "git show HEAD:plugins/project-state/lib/core.mjs | grep -c 'recordStart|computeDrift|currentStart' → 0 — в HEAD этой работы нет", "node --test tests/b2/drift.test.mjs → 6/6 pass, exit 0", "node --test plugins/project-state/test/*.test.mjs → 59/60, единственный красный — известный panel-proof-return"]
resultSummary: "Изменение в core.mjs оставлено без правок: это работа B2 (recordStart, computeDrift, unmeasured, pluginsSource) и таймер долга B1, а не след тестировщика. В HEAD этого кода нет, возврат удалил бы запись события старта и оставил бы drift в unknown. Тест drift 6/6; красный project-state — известный panel-proof-return."
role: BACKEND
scope: [plugins/project-state/lib/core.mjs]
sessions:
  - sessionId: 7f70a59e-c738-43ad-b269-50da65f3534b
    label: BACKEND
    role: BACKEND
    status: sleeping
---

Разобрать изменение в plugins/project-state/lib/core.mjs, оставленное сессией тестировщика, и вернуть дерево в согласованное состояние.

1. `git status --short plugins/project-state/lib/core.mjs` и `git diff plugins/project-state/lib/core.mjs` — что именно изменено и входит ли это в работу B2/B4 или это след копирования тестировщиком.
2. Если изменение чужое и не нужно — вернуть файл к HEAD (`git checkout -- plugins/project-state/lib/core.mjs`) и подтвердить, что `node --test plugins/project-state/test/*.test.mjs` не стал хуже.
3. Если изменение нужно (например, правка из B2) — назвать, из какой задачи, и оставить, приложив доказательство (diff и прогон).
4. Прогнать `node --test tests/b2/drift.test.mjs` и `make test ONLY=project-state` — назвать итоги.

Ответ: что было изменено, решение (вернул/оставил) и почему, прогоны с кодами. Верни сводку в задачу.
