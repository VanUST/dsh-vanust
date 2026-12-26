---
id: TASK-908
kind: task
title: "Проверить удаление каталогов-сирот и тесты резервного копирования сессий"
status: done
revision: 6
createdAt: 2026-12-20T16:26:38.793Z
updatedAt: 2026-12-20T16:27:30.377Z
acceptance:
  - text: "node --check scripts/session-backup.mjs завершился с кодом 0"
    done: false
  - text: "node --test scripts/test/session-backup.test.mjs завершился с кодом 0, все тесты прошли"
    done: false
  - text: "node --test scripts/test/session-watch.test.mjs завершился с кодом 0, все тесты прошли"
    done: false
  - text: "После запуска node scripts/session-backup.mjs prune --keep 7 --json (код 0) в C:\\dsh-kit\\.cache\\session-backups не осталось каталогов без пригодного files.json: все stamp-каталоги видны в list --json"
    done: false
  - text: "В хранилище осталось не больше 7 полных снапшотов; свободное место на C: и размер хранилища измерены после"
    done: false
boardId: task-mxw26294-jdg5z6
chore: true
choreReason: "Нужно подтвердить, что очистка брошенных каталогов-сирот работает и не ломает резервное копирование сессий."
nonScope: ["Не править scripts/session-backup.mjs, scripts/session-guard.ps1, rules/DEPLOYMENT.md", "Не удалять живые логи C:\\Users\\1\\.dsh\\sessions и storages", "Не останавливать и не перезапускать сервер dsh web", "Не запускать node scripts/session-backup.mjs restore --apply"]
owner:
  kind: agent
  label: DEVOPS
  sessionId: 3191cd14-8d63-4456-b425-fb1d26f17777
preset: devops
resultEvidence: ["node --check scripts/session-backup.mjs → node_check_exit=0", "node --test scripts/test/session-backup.test.mjs → tests 7, pass 7, fail 0, exit 0", "node --test scripts/test/session-watch.test.mjs → tests 3, pass 3, fail 0, exit 0", "node scripts/session-backup.mjs prune --keep 7 --json → EXIT_CODE=0, RAW_OUTPUT={\"home\":\"C:\\\\Users\\\\1\\\\.dsh\",\"backup\":\"C:\\\\dsh-kit\\\\.cache\\\\session-backups\",\"command\":\"prune\",\"pruned\":[],\"failed\":[]}", "node scripts/session-backup.mjs list --json → EXIT_CODE=0, list_count=5: 20261220-191605, 20261220-192333, 20261220-192434, 20261220-192534, 20261220-192635", "Хранилище: dirs_total=5, у всех files.json_usable=True; 439 файлов, 776432328 Б (0,72 ГБ); C_free_bytes=100517310464 (93,61 ГБ)", "Процессы: port3080=21456, RUNNING pid=660 powershell.exe (session-guard), RUNNING pid=27604 node.exe (session-watch)"]
resultSummary: "Доработка session-backup.mjs подтверждена: все 5 каталогов-сирот уже удалены наблюдателем при следующем штатном снапшоте (192635 в 19:26:35), в хранилище 5 полных снапшотов с пригодным files.json (лимит 7), сирот нет. node --check exit 0, session-backup.test.mjs 7/7 pass exit 0, session-watch.test.mjs 3/3 pass exit 0, prune --keep 7 --json exit 0 pruned=[], list --json exit 0 (5 снапшотов). Сервер 3080, сторож pid 660 и наблюдатель pid 27604 работают."
role: DEVOPS
scope: ["C:\\dsh-kit\\.cache\\session-backups\\", "Проверочный запуск scripts/session-backup.mjs и scripts/session-watch.mjs без правки файлов"]
sessions:
  - sessionId: 3191cd14-8d63-4456-b425-fb1d26f17777
    label: DEVOPS
    role: DEVOPS
    status: sleeping
---

Подтвердить, что доработанный scripts/session-backup.mjs удаляет брошенные каталоги-сирот в C:\dsh-kit\.cache\session-backups (5 каталогов без files.json от 2026-12-19), не ломает штатную ротацию и проходит существующие тесты session-backup и session-watch. После предыдущей очистки в хранилище оставались 1 полный снапшот и 5 сирот; scripts/session-backup.mjs доработан так, что pruneSnapshots удаляет stamp-каталоги без пригодного files.json старше одного часа. Наблюдатель запускает свежий процесс session-backup.mjs каждые 60 секунд, поэтому доработка применяется без перезапуска сервера.
