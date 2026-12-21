---
id: TASK-452
kind: task
title: "H02 — Модель проекта и переход"
status: done
revision: 10
createdAt: 2026-12-16T14:51:47.771Z
updatedAt: 2026-12-16T15:16:10.597Z
acceptance:
  - text: "Схема и цена отказа проверены архитектором; владелец выбрал производный раздел (поле section); реализация соответствует этой границе данных."
    done: false
  - text: "На копии старого проекта перенос сохраняет идентификаторы, ссылки и историю; повтор ничего не дублирует; возврат восстанавливает прежнее состояние."
    done: false
  - text: "Совместимое чтение старого формата без записи; отсутствие пункта не удаляет, отклонённый не оживает, статус без поля не одобряет; циклы и связи на несколько пунктов показаны, пустой план не подменяется инициативой."
    done: false
boardId: task-mxq90v1n-a7psr2
nonScope: ["Не менять docs/cases/ (кейсы — оракул), docs/ARCHITECTURE.md, docs/analysis/harness-evolution.json, state/ и HARNESS-PLAN.md", "Не менять DSH, профиль, работающий харнесс :3080 и не перезапускать его", "Не менять панель H07 и не добавлять вторую базу/отдельную запись раздела; не мигрировать live state", "Не выводить секреты и чужие переписки"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [R-H02, R-H07, R-H24]
resultArtifacts: [plugins/project-state/lib/plan-fields.mjs, plugins/project-state/lib/state-base.mjs, plugins/project-state/lib/views-data.mjs, plugins/project-state/lib/views-plan-groups.mjs, plugins/project-state/lib/views-plan-rows.mjs, scripts/lib/plan/intake-plan.mjs, docs/cases/h02-model/transition.mjs, docs/cases/h02-model/model.mjs, docs/cases/h02-model/compat.mjs]
resultEvidence: ["node docs/cases/h02-model/transition.mjs → exit 0, run mxq9rdj2-5cqfw-1 (перенос PLAN-011, section/dependsOn, повтор 0 записей, возврат восстановлен)", "node docs/cases/h02-model/model.mjs → exit 0, run mxq9rir9-krk4t-1 (5 и 50 требований, разделы, цикл, пустой план items: [])", "node docs/cases/h02-model/compat.mjs → exit 0, run mxq9rkf1-rr93q-1 (статус без поля proposed, отклонённый сохранён, пропущенное поле и пункт сохранены)", "red на /tmp/h02-red-mxq9fbh6 (база 0b06be3 + драйверы): mxq9gxyb-j8gk8-1, mxq9h004-0dtfa-1, mxq9h1ec-s69pf-1 — exit 1", "node --test plugins/project-state/test/*.test.mjs plugins/analysis/test/document-intake.test.mjs → tests 95, pass 95, fail 0, exit 0", "node scripts/check-file-size.mjs → file ceiling ok, exit 0; node scripts/emit-language-rules.mjs --check → exit 0; node scripts/check-glossary.mjs → exit 0; node scripts/lint-case-surfaces.mjs → exit 0", "docs/ARCHITECTURE.md:62, :131; docs/GUIDE.md:164; docs/TERMINOLOGY.md:79 обновлены; check-documentation --documents-only → exit 0"]
resultSummary: "H02 реализован: модель плана на журнале с section и dependsOn, производные разделы, порядок отдельно, циклы/неизвестные ссылки, пустой план без подмены; совместимое чтение старого формата без записи, предварительный перенос без записи, запись через ядро с ревизией, идемпотентный повтор и возврат на копии. Три независимых кейса H02 зелёные с красным на прежней версии, case_gate ok; документация обновлена, проверка размера файлов и правила языка зелёные. check-documentation остаётся красной из-за не связанной устаревшей записи rules/DEPLOYMENT.md."
role: BACKEND
scope: [plugins/project-state/, scripts/lib/plan/]
---

Зависимость: H01. Роль: BACKEND (ядро состояния); архитектор проверил схему и цену отказа; владелец выбрал границу данных: раздел — производное объединение пунктов инициативы по необязательному полю section, без отдельной записи, статуса и истории; зависимости — отдельное поле dependsOn со ссылками на itemId; порядок — order; задачи остаются в таскборде. Описать и реализовать модель проекта и переход: общие разделы и пункты на существующем журнале; задачи отдельно; порядок отдельно от зависимостей; история отдельно от прогноза. Учесть циклы, ссылку на несколько пунктов и старый формат без полей. Сначала совместимое чтение, затем запись; показать предварительный перенос; повтор без изменений; проверить возврат на копии. Ограничение: новая база и лишняя иерархия не нужны; отсутствие пункта не удаляет; отклонённый не оживает; статус без поля не одобряет.
