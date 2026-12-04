---
id: TASK-170
kind: task
title: "proof-guard: снять устаревшие записи"
status: done
revision: 5
createdAt: 2026-12-04T19:38:16.838Z
updatedAt: 2026-12-04T19:41:41.392Z
acceptance:
  - text: "Каждая запись proof-guard сверена с текущим файлом: если содержимое файла уже не совпадает с записанным хешем, запись снята как устаревшая."
    done: false
  - text: "Записи, где файл совпадает с записанным хешем, оставлены — нарушение живо."
    done: false
  - text: "Негативный контроль: изменённый файл по-прежнему даёт product_shell_violation; make verify зелёный."
    done: false
boardId: task-mx9dz23i-irtcf4
chore: true
choreReason: "В .dsh/proof-guard-violations.json остались четыре записи о правках, которые давно переписаны; они устарели и будут требовать подпись там, где нарушения нет."
nonScope: ["Не трогать продуктовый код и тесты", "Не перезапускать сервер"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [REQ-022]
resultEvidence: ["Сверка: все четыре сохранённых хеша не совпадают с текущими файлами (aaffbad0→1824d02d, 156e7d1f→98721a40, 104f9fd4→2b177442, b89180af→2b177442)", ".dsh/proof-guard-violations.json очищен до [] — живых записей нет", "Негативный контроль: plugins/taskboard/test/shell-resolution.test.mjs 4/4 — временный каталог с изменённым файлом и записью его актуального хеша даёт product_shell_violation", "make test ONLY=taskboard 22/22; make verify 22/22 exit 0"]
resultSummary: "Записи proof-guard очищены от устаревшего: все четыре сохранённых хеша не совпадали с текущими файлами, снимать было нечего. Гейт не ослаблен — негативный контроль с изменённым файлом и записью его актуального хеша по-прежнему даёт product_shell_violation; taskboard 22/22, make verify 22/22."
role: BACKEND
scope: [.dsh/proof-guard-violations.json, plugins/taskboard/test/]
---

Довести proof-guard до чистого состояния: снять устаревшие записи и доказать, что гейт жив.

1. Для каждой из 4 записей: sha256 текущего файла против хеша в записи.
2. Не совпадает — снять запись (записанного содержимого больше нет). Совпадает — оставить, назвать файл.
3. Негативный контроль: временный каталог с изменённым файлом и записью его актуального хеша → `product_shell_violation`.
4. `make test ONLY=taskboard` и `make verify` — коды.

Верни: таблицу «запись → файл → хеш совпал? → снята/оставлена», итоговые числа, негативный контроль, коды проверок.
