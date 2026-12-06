---
id: TASK-843
kind: task
title: "Текущее состояние дерева: что не закоммичено и чем оно отличается от измеренного 14:39"
status: cancelled
revision: 4
createdAt: 2026-12-06T16:06:49.266Z
updatedAt: 2026-12-06T17:32:20.848Z
acceptance:
  - text: "Приведены `git status --short` (полный список или счётчики по областям плюс все пути под plugins/, scripts/, install*, docs/, state/, tests/), `git branch --show-current`, `git log --oneline -3`, `git status -sb` — с кодами возврата"
    done: false
  - text: "Приведён `git diff --stat` по рабочему дереву и отдельно перечень изменённых файлов под plugins/analysis/, plugins/orchestrator/, plugins/taskboard/, plugins/test-cases/, plugins/project-state/, scripts/check-documentation.mjs"
    done: false
  - text: "Названо, какие именно изменения под plugins/analysis/ есть относительно HEAD: только version в package.json или код; если код — какие функции/строки и что меняют"
    done: false
  - text: "Сравнены версии пакетов в исходниках (plugins/*/package.json) и в установленном C:\\Users\\1\\.dsh\\profiles\\web\\node_modules\\@cc\\dsh-*\\package.json: список расхождений"
    done: false
  - text: "Названы неотслеживаемые и игнорируемые каталоги, которые попали бы в коммит (docs/cases/runs, state/views, .cache и т.п.), и что из них уже отслеживается"
    done: false
  - text: "Названы изменённые файлы телефонной работы (kit-update.mjs, install.ps1, install.sh, tests/) и есть ли среди них незакоммиченные правки помимо неё"
    done: false
  - text: "Явно сказано, отличается ли текущее дерево по поведению от 14:39Z: да/нет и чем именно; если по diff этого не установить — так и сказать"
    done: false
  - text: "Ничего не изменено: подтверждено, что после отчёта `git status --short` тот же, и сервер не перезапускался"
    done: false
boardId: task-mxc1ar4b-u49c6n
chore: true
choreReason: "Перед приёмкой и финальным пушем нужно знать точный состав незакоммиченного дерева и не выдать старый прогон за текущий; у оркестратора нет shell."
nonScope: ["Ничего не менять: никаких git add/commit/reset/checkout/stash, записей файлов, install, kit-update, перезапусков", "Не трогать установленный дом C:\\Users\\1\\.dsh (только читать package.json версий)", "Не создавать задачи и не закрывать их", "Не печатать секреты и токены (web-url.txt, .credentials.yaml, .env)"]
owner:
  kind: agent
  label: CONTEXT
  sessionId: aa722eb3-1141-4008-a7ff-2df0db479e35
preset: gatherer
role: CONTEXT
sessions:
  - sessionId: aa722eb3-1141-4008-a7ff-2df0db479e35
    label: CONTEXT
    role: CONTEXT
    status: sleeping
---

Дать цитируемый отчёт о рабочем дереве C:\dsh-kit относительно HEAD dab9b364b4a9d8bbe06dccc07bfffc4bad69bc6d: что изменено и не закоммичено, какие области это затрагивает, и отличается ли текущее дерево по поведению (не только по версиям) от того, на котором 2026-12-06 14:39Z записаны прогоны кейсов приёмки. Нужны факты git и версий, без правок.
