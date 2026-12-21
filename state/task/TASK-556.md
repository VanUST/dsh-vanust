---
id: TASK-556
kind: task
title: "Собрать и подготовить к установке H07/H08-плагины без перезапуска :3080"
status: review
revision: 6
createdAt: 2026-12-21T10:58:56.762Z
updatedAt: 2026-12-21T11:17:36.211Z
acceptance:
  - text: "Новые tarball'ы пяти плагинов собраны, версии подняты, sha256 названы; тесты затронутых плагинов проходят."
    done: false
  - text: ":3080 не останавливался и не перезапускался; профиль не применялся; названо, что drift/следующий dsh web применит сборки и какая команда нужна владельцу."
    done: false
  - text: "Список изменённых файлов и риски установки названы."
    done: false
boardId: task-mxx5wng8-1aphxn
chore: true
choreReason: "Сборка и упаковка изменённых плагинов H07/H08 для следующего перезапуска; деплой-работа, не изменение требования."
nonScope: ["Не останавливать/перезапускать :3080 и другие процессы; не запускать kit-update --apply; не менять исходники плагинов, state, docs, profile/cordis.patch.yml; не выводить секреты"]
owner:
  kind: agent
  label: DEVOPS
preset: devops
role: DEVOPS
scope: [plugins/project-state/package.json, plugins/analysis/package.json, plugins/taskboard/package.json, plugins/project-state-panel/package.json, plugins/designmap/package.json, "plugins/cc-dsh-project-state-*.tgz", "plugins/cc-dsh-analysis-*.tgz", "plugins/cc-dsh-taskboard-*.tgz", "plugins/cc-dsh-project-state-panel-*.tgz", "plugins/cc-dsh-designmap-*.tgz"]
---

Собрать новые версии изменённых плагинов H07/H08 и подготовить их к следующему перезапуску DSH, НЕ останавливая и не перезапуская :3080: project-state (history/reviews/docs-handoff), analysis (история/удаление), taskboard (recordReview/ask taskId/measureReview), project-state-panel (удаление, список, правая колонка, история/ревью, копирование, Overview, регистрация), designmap (общие правила документов). Поднять версии в package.json по существующей схеме, собрать штатным build/pack-plugin, прогнать затронутые тесты, получить tarball'ы в plugins/cc-dsh-*.tgz. Проверить штатным `kit-update --check` / иным существующим способом, что следующий запуск `dsh web` применит новые сборки после остановки сервера; не выполнять `--apply`, не останавливать и не перезапускать :3080. Вернуть версии, пути tarball'ов, sha256, результаты тестов, состояние drift и точную команду/шаг для владельца, чтобы он сам перезапустил DSH.
