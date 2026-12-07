---
id: TASK-613
kind: task
title: "B1-MEASURE Независимый зелёный прогон кейсов B1"
status: done
revision: 6
createdAt: 2026-12-02T16:46:50.805Z
updatedAt: 2026-12-02T16:49:22.324Z
boardId: task-mx6cyyk8-j2b39o
chore: true
choreReason: "Независимый зелёный прогон нужен, чтобы закрыть B1 по правилу происхождения доказательства: исполнитель не может измерить собственный кейс."
nonScope: ["Продуктовый код и тесты не менять", "Красный прогон не повторять: он уже записан на копии прошлой версии", "Живой сервер и установленный профиль не трогать"]
owner:
  kind: agent
  label: TESTER
preset: tester
resultEvidence: ["case_list tag b1: total 4, counts {verified:4}, lastRun.exitCode 0, runs 2 (wrong-product red + green)", "case_gate по task-mx6bimt5-xhj0zy: ok:true, checked 4, blockers [], implementerPreset backend, redSource wrong-product, drift null", "Прогоны: AC-1 mx6czdfk-vgfxs-1, AC-2 mx6czfe1-rosis-1, AC-3 mx6czhjm-cgax9-1, AC-4 mx6czjgm-mir52-1 — все exit 0, runBy.preset tester"]
resultSummary: "Все четыре кейса приёмки B1 измерены зелёным через библиотеку: verified, exit 0, у каждого два прогона (wrong-product red + green), drift null; case_gate по B1 ok:true, blockers [], AC-1..AC-4 покрыты. Тесты и продуктовый код не менялись."
role: TESTER
scope: [docs/cases/]
steps: ["Прогнать case_run для AC-1..AC-4 на текущем дереве", "Показать case_list tag b1: статусы и прогоны", "Показать case_gate по B1: покрытие AC-1..AC-4"]
stepsDone: 0
---

Измерить зелёные прогоны четырёх кейсов приёмки B1 на текущем дереве и подтвердить покрытие критериев.

Кейсы (все связаны с B1 task-mx6bimt5-xhj0zy, у каждого уже есть красный прогон на копии прошлой версии):
- AC-1 `zakrytie-s-prinyatym-polnym-progonom-pishet-dokazatelstvo-i`
- AC-2 `nepolnyy-neuspeshnyy-ili-chuzhoy-progon-ne-podtverzhdaet-tre`
- AC-3 `dolg-schitaet-unverified-violated-i-prosrochennye-otsrochki`
- AC-4 `otsrochka-bez-sroka-ili-tsitaty-vladeltsa-i-keys-bez-kriteri`

Что сделать:
1. Для каждого кейса выполнить прогон через библиотеку (`case_run`, зелёный режим), а не вручную: команда кейса `node --test tests/b1/<файл>`. Если поверхностный файл изменился и кейс помечен устаревшим — это ожидаемо после реализации B1, прогон должен снять устаревание.
2. Не переписывать тесты и продуктовый код. Если тест падает — вернуть падение с цитатой, не «поправлять» его.
3. После четырёх прогонов вызвать `case_gate` по задаче B1 и показать, что все четыре критерия AC-1..AC-4 покрыты допустимым кейсом.
4. Показать `case_list tag b1`: статус, последний прогон, exit code.

Ответ: таблица «критерий → caseId → runId → exit → статус», вывод case_gate по B1, и отдельно — что осталось незакрытым, если что-то осталось. Верни сводку и доказательства в задачу.
