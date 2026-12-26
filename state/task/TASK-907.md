---
id: TASK-907
kind: task
title: "Освободить место: остановить сторожа и наблюдателя, удалить старые снапшоты, проверить ротацию"
status: done
revision: 8
createdAt: 2026-12-20T16:20:14.366Z
updatedAt: 2026-12-20T16:26:41.664Z
acceptance:
  - text: "Измерены размеры до очистки: свободное место на C:, число и суммарный размер снапшотов в C:\\dsh-kit\\.cache\\session-backups, размеры C:\\Users\\1\\.dsh\\sessions, C:\\Users\\1\\.dsh\\storages, C:\\dsh-kit\\.cache\\session-analysis, C:\\dsh-kit\\.cache\\guard"
    done: false
  - text: "node --check scripts/session-backup.mjs и разбор session-guard.ps1 парсером PowerShell проходят без ошибок"
    done: false
  - text: "Старые процессы session-watch.mjs и session-guard.ps1 для C:\\Users\\1\\.dsh остановлены, сервер dsh web продолжает работать"
    done: false
  - text: "Команда node scripts/session-backup.mjs prune --keep 1 --json выполнена с кодом 0; в C:\\dsh-kit\\.cache\\session-backups остался ровно 1 снапшот (самый свежий), суммарный размер и свободное место на C: измерены после"
    done: false
  - text: "Запущены новые процессы session-guard.ps1 и session-watch.mjs; в журнале сторожа есть start pid, наблюдатель пишет watching; через 65 секунд в хранилище не больше 7 снапшотов (ротация работает с новым сторожем)"
    done: false
boardId: task-mxw1xrei-kyc6xe
chore: true
choreReason: "Владелец сообщил, что хранилище сессий и снапшотов занимает ~100 ГБ и после удаления возвращается; нужно освободить место и восстановить ограниченную ротацию."
nonScope: ["Не удалять и не изменять живые логи в C:\\Users\\1\\.dsh\\sessions", "Не удалять и не изменять C:\\Users\\1\\.dsh\\storages", "Не останавливать и не перезапускать сервер dsh web на порту 3080", "Не править scripts/session-guard.ps1, scripts/session-backup.mjs, rules/DEPLOYMENT.md — при ошибке синтаксиса вернуть отказ с текстом ошибки", "Не удалять файлы хранилища вручную через Remove-Item/rm — только командой script prune", "Не использовать $home и не удалять что-либо вне C:\\dsh-kit\\.cache\\session-backups"]
owner:
  kind: agent
  label: DEVOPS
preset: devops
resultEvidence: ["До очистки: Get-PSDrive C — Free 90855849984 B; C:\\dsh-kit\\.cache\\session-backups — 1542 каталога, 84140 файлов, 129468300337 Б (120,58 ГиБ логически, из-за hard-link физически ~9 ГиБ)", "node --check scripts/session-backup.mjs → exit 0; PowerShell parser session-guard.ps1 → guard parse errors=0", "Остановлены session-watch.mjs pid 29388 и session-guard.ps1 pid 6516; сервер dsh web pid 21456 остался слушать 3080", "node scripts/session-backup.mjs prune --keep 1 --json → EXIT_CODE=0, 43.1 с, pruned_count=1536 failed_count=0", "После prune: 1 полный снапшот 20261220-191605 + 5 сирот; session-backups 162743744 Б; C_free_bytes=100566417408 (93,66 ГиБ)", "После запуска новых процессов: guard pid=660 (журнал start pid=660), watch pid=27604 (журнал watching pid 27604); через 70 с list_count=3 (20261220-191605, 20261220-192333, 20261220-192434), в журнале сторожа 175 строк released-old-snapshot", "Итог: session-backups 273 файла 473424465 Б (0,44 ГБ), C_free_bytes=100542939136 (93,64 ГиБ, +9,02 ГиБ); sessions 155346588 Б и storages 5165171 Б не удалялись, прирост от работающего сервера", "Процессы после: guard pid=660, watch pid=27604, port3080 pid=21456; Invoke-WebRequest http://127.0.0.1:3080/ → HTTP 401 (сервер отвечает, нужна авторизация)"]
resultSummary: "Освобождено 9,02 ГиБ на диске C: (свободно 84,62 → 93,64 ГиБ): 1536 старых снапшотов удалены командой prune --keep 1 --json (код 0, failed 0), логический объём хранилища 120,58 → 0,44 ГБ. Старые сторож и наблюдатель остановлены, новые запущены с исправленными скриптами; ротация держит не больше 7 снапшотов (через 70 с было 3), сервер dsh web на 3080 не трогался."
role: DEVOPS
scope: ["C:\\dsh-kit\\.cache\\session-backups\\", "Процессы session-watch.mjs и session-guard.ps1 для C:\\Users\\1\\.dsh", "Измерение размеров каталогов C:\\dsh-kit\\.cache и C:\\Users\\1\\.dsh без изменения содержимого"]
---

Освободить ~100 ГБ, занятых накопленными снапшотами сессий в C:\dsh-kit\.cache\session-backups, и убедиться, что после перезапуска сторожа и наблюдателя ротация снова ограничивает хранилище. Причина: старый процесс session-guard.ps1 держал дескрипторы всех файлов хранилища без общего доступа на удаление, поэтому session-backup.mjs не мог удалять старые снапшоты; session-watch.mjs каждые 2 секунды восстанавливает удалённые живые логи и каждую минуту делает новый снапшот. Оркестратор уже исправил scripts/session-guard.ps1 (сторож держит только самый свежий снапшот и отпускает старые), scripts/session-backup.mjs (команда prune, ротация даже без изменений, сообщения об ошибках удаления) и rules/DEPLOYMENT.md. Нужно применить это в работающем развёртывании, очистить накопленное и измерить результат.
