---
id: TASK-116
kind: task
title: "B20: реестр документов, гейт записи и stale"
status: done
revision: 5
createdAt: 2026-12-04T17:05:07.111Z
updatedAt: 2026-12-04T17:41:55.949Z
acceptance:
  - text: "Незарегистрированный авторский .md в корне и под docs/ отклоняется без создания файла; эфемерные имена (plan-*, report-*, measure-*, snapshot-*, дата, id задачи) перенаправляются с указанием, куда писать."
    done: false
  - text: "Зарегистрированный доменный документ (пример game-design.md) проходит при владельце и сроке; строка реестра не разрешает эфемерный файл."
    done: false
  - text: "Битая ссылка, пропущенная дата и изменённая зависимость дают stale с причиной; причина видна в проекции реестра (state/views) и не хранится вручную."
    done: false
  - text: "make verify зелёный: проверка дат не считает проекции state/views источником устаревания, либо назван другой оставшийся отказ."
    done: false
boardId: task-mx98i47p-dyu4bq
nonScope: ["Не перемещать и не удалять существующие документы (B21)", "Не менять docs/ARCHITECTURE.md — зона архитектора", "Не реализовывать поле human и линт записи (B14)", "Не менять продуктовый код плагинов, кроме проекции реестра в project-state, если без неё нельзя"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [REQ-018]
resultEvidence: ["docs/INDEX.md — реестр (B20 создал 7 строк; B21 добавил PLAN.md → 8); scripts/check-documentation.mjs: --registry-only, --propose (не создаёт файл), аудит существующего дерева", "tests/b20/registry-gate.test.mjs — 6 тестов: 0/6 на старом скрипте (git show HEAD:scripts/check-documentation.mjs, /tmp/b20-red.log), 6/6 после (/tmp/b20-green2.log)", "Гейт на живом дереве: --propose docs/plan-b20.md → document_ephemeral exit 1, test -e → файла нет; --propose docs/notes.md → document_unregistered exit 1; зарегистрированный доменный документ → documentation ok exit 0", "Ложное document_stale против state/views/coverage.json убрано: было [FAIL] document_stale docs/ARCHITECTURE.md (2026-12-03 старше проекции 2026-12-04), стало [AUDIT] только для HANDOFF.md и PLAN.md, documentation ok, exit 0", "state/views/docs.json: complete=true, rows (7 на момент B20), stale=[]; make verify 21/21 → 22/22 после правила language-rules:copies-identical, exit 0", "Кейс D-1 mx99sr2t-f1shx-1 (зелёный, 3/3, REQ-018-C01…C04) и красный mx99snc6 (exit 1) приняты закрытием B21"]
resultSummary: "Реестр живых документов и гейт записи построены: docs/INDEX.md (7 строк, затем 8 с PLAN.md), гейт отклоняет незарегистрированный и эфемерный .md без создания файла, зарегистрированный доменный документ проходит, stale считается один раз и попадает в state/views/docs.json. Ложное устаревание ARCHITECTURE.md против проекции убрано, make verify зелёный. Тесты 0/6 → 6/6. D-1 доказано кейсом TEST-071."
role: BACKEND
scope: [docs/INDEX.md, scripts/check-documentation.mjs, plugins/project-state/lib/views.mjs, plugins/project-state/test/, plugins/cc-dsh-project-state-0.1.42.tgz, plugins/cc-dsh-project-state-0.1.43.tgz, tests/b20/]
---

Построить реестр документов и гейт записи по решению ARCH-DOCS-1 (B20).

1. `docs/INDEX.md` — один реестр: путь, тип, владелец, назначение, срок жизни/дата проверки, дата последней проверки, ссылки. Заполнить его существующими живыми документами (ARCHITECTURE, GUIDE, TERMINOLOGY, DEPLOYMENT, README и доменные), не перемещая файлы.
2. `scripts/check-documentation.mjs` — гейт записи: незарегистрированный авторский `.md` в корне и под `docs/` отклоняется; эфемерные имена (`plan-*`, `report-*`, `measure-*`, `snapshot-*`, дата в имени, id задачи) отклоняются **без создания файла** с указанием, куда записать данные; зарегистрированный доменный документ проходит при владельце и сроке; строка реестра не разрешает эфемерный файл. Режим аудита для существующего дерева — чтобы старые файлы не блокировали проверку до B21.
3. Stale: битая локальная ссылка, пропущенная дата пересмотра, изменение указанной зависимости после проверки — одна причина, считается, а не хранится; проекция реестра в `state/views/` (контракт с ядром состояния), панель читает готовое.
4. Исправить ложное устаревание: `document_stale` по `docs/ARCHITECTURE.md` против `state/views/coverage.json` — проекция не является источником устаревания документа; сравнение должно идти по исходным файлам. После правки `make verify` зелёный.
5. Тесты: отказ незарегистрированного, отказ эфемерного без файла, проход зарегистрированного доменного, stale по битой ссылке; красные до правки/зелёные после для каждого.

Верни: что изменено по файлам, выводы тестов до/после, `make verify` с кодом, что не проверено. Версии плагинов поднимать только если менялся плагин, и тогда перепаковать.
