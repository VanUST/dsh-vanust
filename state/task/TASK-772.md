---
id: TASK-772
kind: task
title: "Финальный пуш ветки"
status: active
revision: 2
createdAt: 2026-12-04T19:45:13.012Z
updatedAt: 2026-12-04T19:45:13.135Z
acceptance:
  - text: "Назван remote и ветка; `git push` выполнен и его код выхода приведён."
    done: false
  - text: "Если remote нет или пуш отклонён — названо точное сообщение и что нужно от владельца."
    done: false
  - text: "Дерево до и после пуша чистое; ничего не переписано и не перезаписано."
    done: false
boardId: task-mx9e7z47-iszvyw
chore: true
choreReason: "Владелец просит финально запушить ветку; работа — доставка уже закоммиченного состояния, без правок кода."
nonScope: ["Не менять файлы и коммиты", "Не перезапускать сервер", "Не трогать установленный профиль"]
owner:
  kind: agent
  label: BACKEND
  sessionId: c4504691-04b2-4f02-a101-c4646636e20c
preset: backend
reqIds: [REQ-343]
role: BACKEND
sessions:
  - sessionId: c4504691-04b2-4f02-a101-c4646636e20c
    label: BACKEND
    role: BACKEND
    status: active
---

Финализировать ветку в удалённом репозитории.

1. `git status --short` — дерево должно быть чистым; если что-то осталось, назови и закоммить только с явным перечислением (без правок содержимого).
2. `git remote -v` и `git branch --show-current` — назови remote и ветку.
3. `git push` (или `git push -u <remote> <branch>`, если upstream не задан). Код выхода обязателен.
4. `git log --oneline -4` и `git status -sb` после пуша — подтверди, что ветка ведёт за собой remote.

Если remote отсутствует или пуш отклонён — приведи точное сообщение git и скажи, что нужно от владельца (адрес или права). Не создавай remote сам.

Верни: remote, ветку, вывод push с кодом, `git status -sb` после, что не проверено.
