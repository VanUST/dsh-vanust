---
id: TASK-906
kind: task
title: "Починить ротацию снапшотов сессий: сторож держит только свежий снапшот"
status: done
revision: 4
createdAt: 2026-12-20T16:19:14.208Z
updatedAt: 2026-12-20T16:27:40.551Z
acceptance:
  - text: "session-guard.ps1 удерживает дескрипторы только файлов каталога самого свежего снапшота и отпускает дескрипторы старых снапшотов"
    done: false
  - text: "session-backup.mjs имеет команду prune, оставляет --keep свежих снапшотов и сообщает об ошибках удаления"
    done: false
  - text: "snapshot() выполняет ротацию даже когда журнал сессий не изменился"
    done: false
  - text: "rules/DEPLOYMENT.md описывает защиту только свежего снапшота и команду prune"
    done: false
boardId: task-mxw1wfpx-1y1xox
chore: true
choreReason: "Операционная ошибка защиты хранилища снапшотов приводит к росту диска до ~100 ГБ; исправление возвращает задуманную ротацию."
inline: true
nonScope: ["Не удалять живые логи сессий в C:\\Users\\1\\.dsh\\sessions", "Не трогать C:\\Users\\1\\.dsh\\storages", "Не останавливать и не перезапускать сервер dsh web", "Не менять профиль и установленные плагины"]
resultEvidence: ["Файлы: scripts/session-guard.ps1 (защита только newestSnapshot, release old-snapshot), scripts/session-backup.mjs (pruneSnapshots, команда prune, ORPHAN_GRACE_MS 1 час, pruneFailed), rules/DEPLOYMENT.md", "node --check scripts/session-backup.mjs → exit 0", "PowerShell parser session-guard.ps1 → guard parse errors=0", "node --test scripts/test/session-backup.test.mjs → 7 pass, 0 fail, exit 0", "node --test scripts/test/session-watch.test.mjs → 3 pass, 0 fail, exit 0", "Работающее развёртывание: сторож pid 660 (журнал start pid=660), наблюдатель pid 27604; в журнале сторожа 175 строк released-old-snapshot; ротация: 3 снапшота через 70 с, затем 5 (лимит 7); 5 сирот удалены наблюдателем при снапшоте 20261220-192635; node scripts/session-backup.mjs list --json — 5 валидных снапшотов, сирот нет"]
resultSummary: "Исправлена причина неограниченного роста хранилища снапшотов: session-guard.ps1 теперь держит дескрипторы только файлов самого свежего снапшота и отпускает старые; session-backup.mjs получил команду prune, ротацию даже при неизменном журнале, сообщение об ошибках удаления и удаление брошенных stamp-каталогов без files.json старше часа; rules/DEPLOYMENT.md обновлён. В работающем развёртывании новый сторож pid 660 отпустил старые снапшоты, prune удалил 1536, ротация держит не более 7, сирот нет."
scope: [scripts/session-guard.ps1, scripts/session-backup.mjs, rules/DEPLOYMENT.md]
steps: ["Прочитать session-guard.ps1, session-backup.mjs, rules/DEPLOYMENT.md", "Исправить защиту хранилища в session-guard.ps1", "Добавить prune и ротацию в session-backup.mjs", "Обновить rules/DEPLOYMENT.md"]
stepsDone: 4
---

Устранить причину неограниченного роста хранилища снапшотов сессий: session-guard.ps1 держит дескрипторы всех старых снапшотов без общего доступа на удаление, поэтому ротация session-backup.mjs молча не может их удалить. Ограничить защиту сторожа самым свежим снапшотом, добавить в session-backup.mjs явную команду prune и не скрывать ошибки очистки, обновить описание в rules/DEPLOYMENT.md.
