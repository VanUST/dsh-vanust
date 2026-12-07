---
id: TASK-895
kind: task
title: "Патч харнесса: у standard/ptc/minimal/cordis порог flash 0.5"
status: done
revision: 5
createdAt: 2026-12-06T20:49:44.557Z
updatedAt: 2026-12-06T20:56:46.406Z
boardId: task-mxcbegw4-kov08b
chore: true
choreReason: "Владелец требует один порог 0.5 для всех маршрутов deepseek-flash; четыре пресета харнесса (standard, ptc, minimal, cordis) дают 0.8, потому что монтируют компакцию без конфига. Правка в установленном харнессе, значит нужен скрипт-патч, как у двух существующих."
nonScope: ["Живая установка node_modules: только чтение, --apply без --in-place на копию", "Профиль и плагины кита не менять", "Сервер не перезапускать"]
owner:
  kind: agent
  label: BACKEND
  sessionId: 676b3013-465e-423c-9b5f-b852eeb3e54d
preset: backend
resultEvidence: ["На копии: 0.8/727040 до, 0.5/524288 после; повторный apply — no-op; revert возвращает", "Шаг вписан в install.sh, install.ps1, kit-update"]
resultSummary: "Скрипт патча готов и доказан на копии; шаг установки вписан."
role: BACKEND
scope: [scripts/harness-compaction-flash.mjs]
sessions:
  - sessionId: 676b3013-465e-423c-9b5f-b852eeb3e54d
    label: BACKEND
    role: BACKEND
    status: sleeping
---

Сделать патч кита к установленному харнессу: у четырёх пресетов харнесса (standard, ptc, minimal, cordis) компакция для deepseek-flash должна стать 0.5, как у двенадцати пресетов кита.

Сделай:
1. Новый скрипт scripts/harness-compaction-flash.mjs по образцу scripts/harness-cookie-samesite.mjs: --check (состояние и версия установленного пакета), --apply (по умолчанию на копию, --in-place на установленный), --revert, --json, идемпотентность, предупреждение «обновление харнесса заменит патч».
2. Патч: в четырёх preset-файлах dsh-web-app добавить `config:` с `modelPolicies` для `deepseek-official/deepseek-flash` и `thresholdRatio: 0.5` у строки compaction-basic; остальные байты не трогать; анкер не найден или найден дважды — отказ с кодом 2 и ничего не записано.
3. Докажи на копии: без патча резолвер плагина (resolveConfig → resolveTargetPolicy → resolveCompactSpec) даёт 0.8/727040, после — 0.5/524288 для всех четырёх; повторный --apply печатает «nothing to change».
4. Прогони node --check и приведи выводы с кодами возврата.
5. Скажи точное место шага установки (install.sh, install.ps1, scripts/kit-update.mjs) и впиши его в те же места, где стоят два существующих патча (или назови, если впиcать нельзя и почему).

Живую установку не трогай, профиль и плагины кита не меняй, сервер не перезапускай.
