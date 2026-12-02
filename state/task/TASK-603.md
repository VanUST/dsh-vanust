---
id: TASK-603
kind: task
title: "L1: линт поверхности + research-first allowPaths/waiver (FR1, FR2, NFR1)"
status: done
revision: 7
createdAt: 2026-12-01T19:43:19.093Z
updatedAt: 2026-12-01T20:16:57.428Z
acceptance:
  - text: "Линт существует в scripts/audit-preset-composition.mjs (флаг --surface-lint), документирован в шапке файла и входит в make verify"
    done: false
  - text: "Красный прогон на дереве ДО правок профиля: exit ≠ 0, в отчёте назван research_waive как замаскированный (dead) инструмент; delegate_review НЕ помечен"
    done: false
  - text: "Зелёный прогон после правок P2.1/P2.2: exit 0"
    done: false
  - text: "P2.1: research-first получает allowPaths с docs/, reports/ и .dsh/ (относительные префиксы); запись нового файла в reports/ и docs/ проходит без поиска, файл кода вне путей — по-прежнему отказан"
    done: false
  - text: "P2.2: research_waive добавлен в allow оркестратора и не добавлен ни в один детский allow"
    done: false
  - text: "Пустой профиль — exit 2 с reason, без исключения; токены-не-инструменты (diagram, file:line) не дают находок"
    done: false
  - text: "Тест линта есть и падает, если детектор перестаёт ловить оба класса"
    done: false
  - text: "make verify и make test зелёные после правок; числа бюджета оркестратора пересчитаны по измерению"
    done: false
boardId: task-mx53u1mu-ezb66v
nonScope: ["персоны пресетов и комментарии профиля (P1, P4) — отдельная задача", "proof-guard и его область (P5) — решение владельца ещё не принято", "ROOT_POLICY/CHILD_POLICY (P3) — отдельная задача", "таблица required output (FR3) — отдельная задача", "перезапуск сервера и сведение машины — полоса DEVOPS"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [REQ-322, REQ-323, REQ-325]
resultEvidence: ["scripts/audit-preset-composition.mjs:245-330 — линт (класс A/B, retired-список, exit 2); Makefile:167; docs/GUIDE.md:97,101", "profile/cordis.patch.yml:940 allowPaths; :539-543 research_waive/skill_grow/skill_forget; :766 task_list у DEVOPS; :899-903 retired tools; :378-391 бюджет", "TEST-140 surface-lint: red mx54yptl-55jtc-1 (wrong-product exit 1), green mx54yru3-nt89b-1 (exit 0), negative control exit 1", "TEST-141 allowPaths: red mx54ywh2-jhq78-1 (declaredPrefixes 0), green mx54yy9u-9hfj5-1 (exit 0)", "case_gate task-mx53u1mu-ezb66v: ok true, blockers [], оба кейса redSource wrong-product, автор/раннер tester, имплементер backend"]
resultSummary: "Линт поверхности и allowPaths/waiver приняты: TEST-140 (линт, red на копии git HEAD, green на текущем дереве) и TEST-141 (allowPaths, red без конфига) измерены TESTER, case_gate зелёный. make verify exit 0; три выхода за наряд зафиксированы и обоснованы (skill_grow/forget по ROOT_POLICY, task_list для DEVOPS, retired-список с причиной)."
role: BACKEND
scope: [scripts/audit-preset-composition.mjs, Makefile, profile/cordis.patch.yml, docs/GUIDE.md, scripts/]
---

Добавить в кит детерминированный линт поверхности роли и починить два конфигурационных дефекта, доказав оба прогона. Линт сверяет два класса: (A) инструмент, обещанный в персонах/политиках, но отсутствующий в поверхности пресета; (B) зарегистрированный глобальный инструмент, которого не допускает ни один allow-лист (мёртвый). Линт обязан быть КРАСНЫМ на текущем дереве и назвать research_waive; после правок P2.1/P2.2 — ЗЕЛЁНЫМ. delegate_review помечать нельзя: он виден, потому что регистрация уровня агента переживает tools.restrict.
