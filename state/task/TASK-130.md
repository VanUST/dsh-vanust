---
id: TASK-130
kind: task
title: "TASK-085: пресет вызывающего в закрытии задачи"
status: done
revision: 5
createdAt: 2026-12-04T18:00:44.916Z
updatedAt: 2026-12-04T18:09:52.438Z
acceptance:
  - text: "Пресет вызывающего берётся из надёжного источника: для сессии BACKEND-ребёнка он находится, для корня без пресета остаётся неизвестным."
    done: false
  - text: "Делегированная BACKEND-сессия может подписать shellResolution by:\"backend\" для файла plugins/; корень без пресета по-прежнему получает отказ role_required."
    done: false
  - text: "Тесты: красный на текущем коде (пресет не находится) и зелёный после; остальные тесты таскборда зелёные; архив перепакован."
    done: false
boardId: task-mx9ahn8x-m3mxcy
nonScope: ["Не менять правило владельца области и сам гейт product_shell_violation", "Не перезапускать сервер и не устанавливать архивы", "Не закрывать задачи"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [EX-4]
resultEvidence: ["plugins/taskboard/test/shell-resolution.test.mjs: 4/4, delegated header + root without preset", "make test ONLY=taskboard: 22/22; make verify: 22/22", "plugins/cc-dsh-taskboard-0.1.124.tgz sha256 879150f45c44cd06b9a61c887920b3dfe622d1825e3ec6a77198d452cf6a1a57"]
resultSummary: "Источник пресета в закрытии задачи исправлен: проекция agentPresets → session.header.agentPreset → exec.agent.preset; при неизвестном пресете отказ сохраняется. Тесты shell-resolution 4/4 (красный 0/4 на старом коде), taskboard 22/22, make test ONLY=taskboard 22/22, make verify 22/22; архив taskboard 0.1.124, sha256 879150f45c44cd06b9a61c887920b3dfe622d1825e3ec6a77198d452cf6a1a57."
role: BACKEND
scope: [plugins/taskboard/taskboard.mjs, plugins/taskboard/package.json, plugins/taskboard/test/, plugins/cc-dsh-taskboard-0.1.124.tgz]
---

Починить источник пресета в закрытии задачи: делегированная роль не может подписать снятие нарушения, хотя она и есть владелец области.

1. Найти, откуда берётся пресет вызывающего в живом вызове `task_close` (exec.agent.preset, сессия, точка монтирования), и почему у делегированного BACKEND он пуст: воспроизвести формой exec, какую получает ребёнок.
2. Читать пресет из надёжного источника (несколько мест по порядку), сохраняя отказ, когда пресет действительно неизвестен.
3. Тесты: существующая форма (корень без пресета) по-прежнему отказывает; форма делегированной сессии BACKEND подписывает `shellResolution by:"backend"` для файла `plugins/`; красный на текущем коде, зелёный после.
4. Перепаковать taskboard с подъёмом версии; `make verify` зелёный.

Верни: где был пустой пресет, что изменено, выводы тестов до/после, версию и SHA-256 архива, что не проверено.
