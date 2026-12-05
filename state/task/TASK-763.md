---
id: TASK-763
kind: task
title: "Словарь и долг: два расхождения архитектора"
status: done
revision: 5
createdAt: 2026-12-04T19:30:42.868Z
updatedAt: 2026-12-04T19:34:14.425Z
acceptance:
  - text: "`node scripts/check-documentation.mjs` и `make verify` — коды; документ ≤ 24576 байт."
    done: false
  - text: "Словарь исправлен: приём требования принадлежит записи анализа, а не библиотеке кейсов (docs/TERMINOLOGY.md:86), с проверкой словаря."
    done: false
  - text: "Расхождение «план обещает исключать черновики из долга, а debt() их не исключает» либо исправлено кодом с тестом, либо названо решением владельца с обоснованием."
    done: false
  - text: "Полный make test и make verify зелёные; изменённый архив перепакован."
    done: false
boardId: task-mx9dpbwu-3pna71
nonScope: ["Не менять docs/ARCHITECTURE.md", "Не перезапускать сервер", "Не трогать другие плагины без нужды"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [REQ-343]
resultEvidence: ["docs/TERMINOLOGY.md:86 — приём требования = запись в запись анализа черновиком; check-glossary ok (96 слов, 2 внутренних имени, 11 запрещённых заменителей)", "plugins/analysis/store.mjs:2288 — debt() пропускает draft; тест «a draft requirement is not debt until the owner confirms it» красный на старом store и зелёный после", "Полный make test 143/143 exit 0; make verify 22/22 exit 0; check-documentation ok; docs/ARCHITECTURE.md 24 543 байта", "Архив analysis 0.1.42 cd324a8f…"]
resultSummary: "Оба расхождения архитектора закрыты: словарь относит приём требования к записи анализа, а debt() больше не считает черновик долгом — это совпадает с обещанием плана и записью init-intake. Тест красный до правки и зелёный после; make test 143/143, make verify 22/22."
role: BACKEND
scope: [docs/TERMINOLOGY.md, plugins/analysis/store.mjs, plugins/analysis/package.json, plugins/analysis/test/, plugins/cc-dsh-analysis-0.1.42.tgz]
---

Закрыть два расхождения, названные архитектором, и подтвердить, что гейты снова зелёные.

1. Прогони `node scripts/check-documentation.mjs`, `make verify`, `wc -c docs/ARCHITECTURE.md` — назови коды и размер (лимит 24576).
2. Исправь `docs/TERMINOLOGY.md:86`: приём требования — операция записи анализа, а не библиотеки кейсов; прогони `node scripts/check-glossary.mjs`.
3. Разберись с долгом и черновиками: `views.mjs:761–764` против `store.mjs:2287–2298`. Если черновик не должен считаться долгом (как говорит запись init-intake), исправь `debt()` с тестом (красный до, зелёный после) и перепакуй analysis; если это решение владельца — назови его и не меняй код.
4. `make test` и `make verify` — коды.

Верни: коды проверок и размер документа, что исправлено в словаре, решение по долгу с доказательством, версию и sha архива, что не проверено.
