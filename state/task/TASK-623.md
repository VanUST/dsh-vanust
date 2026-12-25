---
id: TASK-623
kind: task
title: "DEVOPS — остановить временный кандидат H08 на :3081"
status: done
revision: 7
createdAt: 2026-12-22T11:01:06.494Z
updatedAt: 2026-12-22T12:17:00.046Z
acceptance:
  - text: "Названы команды/вывод/коды, состояние :3080 и :3081, что не проверено."
    done: false
boardId: task-mxylfack-6kq5an
chore: true
choreReason: "Остановка временного кандидата H08 после завершения проверки; рабочий :3080 не останавливается."
nonScope: ["Не останавливать и не менять :3080, production profile/state/docs; временные файлы только в /tmp"]
owner:
  kind: agent
  label: DEVOPS
preset: devops
resultEvidence: ["tr '\\0' '\\n' < /proc/190802/environ | grep DSH_HOME -> /tmp/h08-candidate/home", "kill -TERM 190802 exit 0; ss -ltnp | grep ':3081' пусто; curl :3081 -> HTTP 000 exit 7", "ss -ltnp | grep ':3080' -> pid 6151; ps 6151 старт 13:05:46; curl :3080 -> HTTP 401 exit 0"]
resultSummary: "Временный кандидат H08 на :3081 остановлен: PID 190802 завершён, слушателя на :3081 нет (HTTP 000), дочерних процессов нет. Рабочий :3080 не менялся: PID 6151, старт 13:05:46, HTTP 401. Production-профиль, state и docs не трогались; /tmp/h08-candidate оставлен как есть."
role: DEVOPS
---

Остановить только временный процесс H08 на :3081 (PID 190802 из /tmp/h08-candidate), проверить что порт :3081 освобождён, а рабочий :3080 (PID 6151) не изменился и отвечает HTTP 401. Временные файлы /tmp/h08-candidate можно оставить или удалить безопасно; production profile/state/docs не трогать. Вернуть команды/вывод/коды, PID/состояние :3080 и что не проверено.
