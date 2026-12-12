---
id: TASK-900
kind: task
title: "Конвергенция кита больше не сносит сторонние плагины профиля"
status: done
revision: 4
createdAt: 2026-12-11T18:13:34.529Z
updatedAt: 2026-12-11T18:14:07.262Z
acceptance:
  - text: "installedKitNames возвращает только пакеты из tar-боллов кита, не трогая registry- и пользовательские file-зависимости"
    done: false
  - text: "dsh plugin --profile web add dshmarket@1.87.1 dsh-web-mobile@3.3.6 --save-exact проходит, node_modules их содержит"
    done: false
  - text: "альтернативный сервер :3095 поднимается без 'cannot resolve profile bundle' и показывает вкладку Plugin Market"
    done: false
  - text: "dsh plugin ... why/--dump-config без ошибок"
    done: false
boardId: task-mxjb0v54-t9ker2
chore: true
choreReason: "регрессия конвергенции кита, найденная владельцем при перезапуске: плагины профиля пропали"
inline: true
nonScope: ["plugins/**", profile/cordis.patch.yml]
resultEvidence: ["installedKitNames на смешанном наборе зависимостей вернул только @cc/dsh-analysis (registry- и пользовательские file-зависимости не тронуты)", "dsh plugin --profile web add dshmarket@1.87.1 dsh-web-mobile@3.3.6 --save-exact -> pnpm v11.7.0, Packages: +5", "живой package.json: dshmarket 1.87.1, dsh-web-mobile 3.3.6; node_modules содержит оба", "альтернативный сервер :3095: в логе нет 'cannot resolve profile bundle', в Plugins есть вкладка Plugin Market, боковая панель тоже", "node --check scripts/kit-update.mjs -> exit 0; коммит d228142"]
resultSummary: "Причина найдена: конвергенция кита (kit-update --apply) удаляла ВСЕ зависимости профиля перед повторной установкой тарболов и считала сторонний registry-пакет расхождением набора, поэтому dshmarket и dsh-web-mobile сносились при каждом запуске. Теперь удаляются и сравниваются только пакеты, поставленные из тарболов кита; оба плагина переустановлены в живой профиль и монтируются."
scope: [scripts/kit-update.mjs, profile/package.json]
steps: ["найти причину: kit-update удалял все зависимости профиля", "оставить удаление только для tar-боллов кита", "сравнение набора плагинов считать только по пакетам кита", "переустановить оба плагина в живой профиль", "проверить запуск :3095 и вкладку Plugin Market"]
stepsDone: 5
---

Запуск кита (kit-update --apply) оставляет в профиле зависимости, установленные не из тарболов кита: dshmarket и dsh-web-mobile не исчезают из package.json и node_modules при следующем старте, и сервер снова их монтирует.
