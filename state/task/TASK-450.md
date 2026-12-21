---
id: TASK-450
kind: task
title: "Вернуть notes/TODO.md к HEAD"
status: done
revision: 4
createdAt: 2026-12-16T14:43:34.543Z
updatedAt: 2026-12-16T14:45:21.839Z
acceptance:
  - text: "notes/TODO.md совпадает с HEAD, строка 6 восстановлена, git diff пуст."
    done: false
boardId: task-mxq8qa5v-h8d2fw
chore: true
choreReason: "Случайное удаление строки в notes/TODO.md во время замера H01; это восстановление файла, а не реализация требования."
inline: true
nonScope: ["Не менять другие файлы, не коммитить, не трогать state/ и работающий харнесс"]
resultEvidence: ["git diff -- notes/TODO.md → пусто, exit 0", "git hash-object notes/TODO.md = git rev-parse HEAD:notes/TODO.md = 5b79f93e7c1ac64d4f649c4fa5094837dbe223c8", "wc -l notes/TODO.md = 43; строка 27 — 6) Добавить возможность регистрации документ"]
resultSummary: "notes/TODO.md возвращён к HEAD: восстановлена удалённая строка 6, git diff и git status пусты, blob совпадает с HEAD (5b79f93)."
scope: [notes/TODO.md]
---

Вернуть notes/TODO.md к содержимому HEAD: восстановить удалённую строку «6) Добавить возможность регистрации документ» между строками 5 и 7; ничего больше не менять и не коммитить. После правки убедиться, что git diff -- notes/TODO.md пуст.
