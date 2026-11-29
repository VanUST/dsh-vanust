---
id: TASK-527
kind: task
title: "Батч: иерархия в панели и виды"
status: done
revision: 5
createdAt: 2026-11-29T11:54:32.974Z
updatedAt: 2026-11-29T12:01:38.749Z
boardId: task-mx1s7hsm-57bsxf
chore: true
choreReason: "Нужно выкатить генератор видов и панель, иначе работающий сервер перезаписывает индекс старой версией и иерархия показывает пустоту."
nonScope: ["Не менять код по существу.", "Не трогать посторонние неотслеживаемые файлы."]
owner:
  kind: agent
  label: DEVOPS
preset: devops
resultEvidence: ["Коммит 60f1fe9: 47 файлов, +1393/−166; push 8e7660e..60f1fe9 main -> main, локальное и удалённое совпадают.", "Пакеты: project-state 0.1.25 → 0.1.26 (cb230d0b…), project-state-panel 0.1.54 → 0.1.55 (bee2ae5b…); прежние tgz удалены.", "make verify exit 0 до и после коммита: 20/20 portability, boundaries ok, documentation ok, 147 строк пресетов 0 отказов, schema-lint и context-budget 0 red.", "kit-update: install-plugins project-state 0.1.26 и project-state-panel 0.1.55; установлены 0.1.25 и 0.1.54."]
resultSummary: "Батч иерархии закоммичен и запушен (60f1fe9): генератор видов 0.1.26 и панель 0.1.55 собраны, verify зелёный до и после коммита; для живой работы нужен перезапуск."
role: DEVOPS
scope: [packages/, plugins/project-state/package.json, plugins/project-state-panel/package.json]
---

Собери и закоммить иерархию: генератор видов (инициатива в строке требования, индекс кейсов) и панель (три уровня, живой режим, поиск). Подними версии project-state и project-state-panel, пересобери пакеты, удали прежние tgz, прогони make verify, закоммить и запушь. Отдельно приложи план kit-update: какие версии сейчас установлены и какие встанут после перезапуска. Верни: коммит, версии и sha256, вывод verify и push, план.
