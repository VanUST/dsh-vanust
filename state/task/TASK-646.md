---
id: TASK-646
kind: task
title: "Сборка: перепаковка orchestrator и бюджет страницы архитектуры"
status: done
revision: 5
createdAt: 2026-12-02T13:05:09.041Z
updatedAt: 2026-12-02T13:46:28.036Z
boardId: task-mx651u5l-fq92gw
chore: true
choreReason: "После правок политики оркестратора и контракта нужно перепаковать orchestrator и привести бюджет страницы архитектуры в соответствие, иначе make verify красный и машину не свести."
nonScope: ["перезапуск и сведение — DEVOPS", "правки текста контракта", "кейсы"]
owner:
  kind: agent
  label: BACKEND
preset: backend
resultEvidence: ["бюджет страницы 22528 → 23040 (замер 22674, запас 366), страница приходит целиком (section 22673, truncated false)", "пробы «страница сверх бюджета» связаны с константой — потолок 23111 снят, следующий подъём бюджета не ломает тесты", "перепакованы orchestrator 0.1.100 и state-feed 0.1.16; сверка 30 tarball'ов: mismatched 0", "make verify 20/20 PASS, exit 0; make test ONLY=state-feed 3/3, ONLY=orchestrator 15/15", "восстановлен plugins/state-feed/lib/feed.mjs после перезаписи PostScript-файлом 61 856 007 байт (ImageMagick); других повреждённых файлов не найдено"]
resultSummary: "Дерево собрано: бюджет страницы архитектуры 23040 по замеру, пробы теста связаны с константой (потолок снят), перепакованы orchestrator 0.1.100 и state-feed 0.1.16, make verify 20/20. По ходу восстановлен plugins/state-feed/lib/feed.mjs, перезаписанный PostScript-файлом на 61 МБ."
role: BACKEND
scope: [plugins/, scripts/]
---

Собрать дерево после правок политики и контракта: перепаковать orchestrator (и всё, что разошлось), поднять бюджет страницы архитектуры по замеру, доказать make verify 20/20 и сверку всех tarball'ов.
