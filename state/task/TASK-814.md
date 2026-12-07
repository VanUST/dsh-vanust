---
id: TASK-814
kind: task
title: "Реестр документов: вернуть PLAN.md в согласие с деревом"
status: done
revision: 8
createdAt: 2026-12-06T10:20:02.819Z
updatedAt: 2026-12-06T14:40:28.331Z
acceptance:
  - text: "PLAN.md существует и согласован с docs/INDEX.md и docs/GUIDE.md, либо записано решение владельца о выводе документа (тогда реестр и ссылки обновлены) — без выдумывания плана"
    done: false
  - text: "node scripts/check-documentation.mjs завершается кодом 0 и не сообщает о PLAN.md/HARNESS-REVIEW.md"
    done: false
  - text: "Проверка по-прежнему замечает действительно пропавшую зависимость: показать красный прогон на временно сломанной ссылке (в копии или с восстановлением), затем зелёный"
    done: false
  - text: "plugins/project-state/README.md не противоречит поведению plugins/project-state/lib/core.mjs (запись plan.yaml/проекции); исправлен тот текст, который неверен"
    done: false
  - text: "Даты в реестре не сдвинуты ради видимости: меняется только строка, чьё содержимое изменилось"
    done: false
boardId: task-mxbowb6y-spjf2s
nonScope: ["Не трогать docs/ARCHITECTURE.md и docs/analysis/: ими занят архитектор", "Не менять код плагинов и не запускать продукт, кроме check-documentation и его тестов", "Не перезаписывать историю git и не делать коммитов", "Не менять PLAN.md по смыслу: только восстановление недостающей версии"]
owner:
  kind: agent
  label: DOCS
  sessionId: 8ba76feb-6b9e-4453-b368-4bc5284853e6
preset: docs
reqIds: [REQ-350]
resultEvidence: ["node scripts/check-documentation.mjs: exit 0, \"documentation ok\" после восстановления PLAN.md; до — exit 1 (document_missing PLAN.md, document_link_broken)", "Красный на одноразовой копии с пропавшей ссылкой и тест tests/b20/registry-gate.test.mjs 6/6 — проверка по-прежнему ловит пропуск", "git checkout HEAD -- PLAN.md, hash-object совпал с HEAD (blob b669297, 390 строк)", "case_run r-5-odnim-progonom-matritsa-rovno-po-kriteriyam-pozdniy-otka, run mxby71gc-l0rem-1: exit 0, 8/8, R5-AC-1..3, verified rev 7"]
resultSummary: "PLAN.md восстановлен из HEAD байт в байт, реестр и GUIDE согласованы без правок дат, README плагина состояния исправлен; проверка документации зелёная и по-прежнему ловит пропавшую зависимость. R-5 подтверждён прогоном составного кейса."
role: DOCS
scope: [PLAN.md, docs/INDEX.md, docs/GUIDE.md, plugins/project-state/README.md]
sessions:
  - sessionId: 8ba76feb-6b9e-4453-b368-4bc5284853e6
    label: DOCS
    role: DOCS
    status: sleeping
---

Привести реестр живых документов в согласие с деревом: PLAN.md зарегистрирован, но отсутствует, а docs/INDEX.md и docs/GUIDE.md на него ссылаются, поэтому node scripts/check-documentation.mjs красный. Установить причину (незакоммиченное удаление или закоммиченный вывод), восстановить согласованную версию из git, если она есть, иначе вынести решение владельцу через task_break. Затем устранить известное смысловое расхождение между plugins/project-state/README.md и поведением plugins/project-state/lib/core.mjs. Доказать: проверка документации зелёная и по-прежнему ловит пропавшую зависимость.
