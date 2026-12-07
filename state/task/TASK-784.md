---
id: TASK-784
kind: task
title: "Решение: поверхность кейса и файлы реализации"
status: done
revision: 5
createdAt: 2026-12-05T19:01:01.222Z
updatedAt: 2026-12-05T19:55:12.706Z
boardId: task-mxas2mu5-aulorh
chore: true
choreReason: "Владелец попросил согласовать с архитектором конфликт: ревью требует включить в поверхность кейса файлы допуска и проекции, а правило поверхности их запрещает, хотя десятки существующих кейсов уже их объявляют."
nonScope: ["plugins/ — не менять код", "docs/cases/ — не менять кейсы", "state/ — не менять журнал", "Не запускать приёмочные прогоны и не перезапускать сервер"]
owner:
  kind: agent
  label: ARCHITECT
preset: architect
reqIds: [REQ-331]
resultEvidence: ["docs/ARCHITECTURE.md §2: абзац CT-SURFACE — компонент, названный каталогом, это весь компонент; хеш поверхности считает каталог деревом", "docs/ARCHITECTURE.md §4: строка инварианта о поверхности кейса", "Решение ARCH-SURFACE-1 записано в docs/analysis/init-wave3.json (rev 58), отвергнутые альтернативы названы", "Исполнить: plugins/test-cases/lib/schema.mjs:27 — fileHash считает каталог деревом; B-1 называет plugins/analysis/ и plugins/project-state/"]
resultSummary: "Архитектор решил: правило W-3 остаётся, файлы реализации в surfaceFiles по-прежнему отклоняются; контракт уточнён так, что каталог компонента — вся поверхность, а хеш считает каталог деревом. Это даёт ревью чувствительность к правке store.mjs и lib/views.mjs без ослабления правила. Решение ARCH-SURFACE-1 записано в запись анализа, архитектура обновлена."
role: ARCHITECT
scope: [docs/ARCHITECTURE.md, "docs/analysis/init-wave3.json — чтение", "plugins/test-cases/lib/surface.mjs — чтение", "plugins/test-cases/test-cases.mjs — чтение", "scripts/lint-case-surfaces.mjs — чтение", "docs/cases/ — чтение"]
---

Решить конфликт между ревью и правилом поверхности кейса: ревью (пункт 1) требует, чтобы кейс приёмки B-1 объявлял файлы допуска и проекции (plugins/analysis/store.mjs, plugins/project-state/lib/views.mjs, plugins/project-state/lib/coverage.mjs), чтобы их изменение помечало кейс устаревшим; правило plugins/test-cases/lib/surface.mjs:39-68 отказывает им как внутренним (surface_internal), хотя десятки существующих кейсов уже объявляют те же файлы. Верни решение, которое можно исполнить.
