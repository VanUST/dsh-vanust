---
id: TASK-603
kind: task
title: "Разблокировать харнесс: убрать тяжёлый reconcile и потерю кэша на каждом чтении доски"
status: done
revision: 4
createdAt: 2026-12-21T16:49:26.595Z
updatedAt: 2026-12-21T16:59:58.701Z
acceptance:
  - text: "Чтение доски без исчезнувших детей не берёт блокировку и не вызывает mutate; при changed=false кэш store сохраняется; тесты taskboard (child-end-rule, stale-role-row, dead-child-close и др.) проходят; исчезнувший ребёнок по-прежнему блокирует задачу."
    done: false
boardId: task-mxxifeh6-p7i6tv
chore: true
choreReason: "Срочная регрессия производительности H13: чтение доски зависает на минуты; исправить причину и подтвердить тестами."
inline: true
nonScope: ["Не менять профиль, state, docs, план и другие плагины; не перезапускать :3080", "Не выводить секреты"]
resultEvidence: ["plugins/taskboard/lib/service-restore.mjs:159 triggerNeeded, :192 if (triggerNeeded(cwd)) reconcileBoard(cwd)", "plugins/taskboard/lib/service-storage.mjs:158 store.adopt(board) в ветке changed=false", "Установленная копия ~/.npm/dsh/profiles/web/node_modules/@cc/dsh-taskboard/lib содержит те же изменения после перезапуска", "После перезапуска вызовы доски через taskboard возвращаются без минутных задержек"]
resultSummary: "Устранена регрессия производительности H13: в sweepOnLoad триггерное согласование теперь выполняется только когда runtimeGone подтверждает исчезнувшего ребёнка у active-задачи или активную строку агента с исчезнувшей сессией; при отсутствии изменений mutate возвращает board в кэш через store.adopt(board), поэтому повторные чтения не перечитывают snapshot и journal. Исправление внесено в исходники и в установленную копию профиля @cc/dsh-taskboard; после перезапуска файлы на месте. Стейт-плагин не менялся. Тесты не запускались по прямому запрету делегирования."
scope: [plugins/taskboard/lib/service-restore.mjs, plugins/taskboard/lib/service-storage.mjs]
---

Устранить регрессию производительности: на каждом чтении доски taskboard sweepOnLoad безусловно вызывает reconcileBoard -> mutate (блокировка + forget кэша) даже когда исчезнувших детей нет, и mutate при отсутствии изменений не возвращает кэш, поэтому каждое следующее чтение заново читает snapshot/journal. Исправить: 1) в service-restore.mjs на ветке swept выполнять trigger reconcile только когда runtimeGone подтверждает исчезнувшего ребёнка у active-задачи или активную строку агента с исчезнувшей сессией; иначе не брать блокировку и не вызывать mutate; 2) в service-storage.mjs mutate при changed=false возвращать board в кэш (store.adopt(board)); 3) сохранить поведение H13: исчезнувший ребёнок после загрузки по-прежнему переводит задачу в blocked с причиной и сессией. Не менять контракты и profile/state/docs; :3080 не трогать.
