---
id: TASK-943
kind: task
title: "Привести кейсы подписей плана к английской оболочке"
status: done
revision: 8
createdAt: 2026-12-08T10:55:13.426Z
updatedAt: 2026-12-08T11:07:34.629Z
acceptance:
  - text: "Ни один действующий кейс не требует русских подписей; замена или правка называет английскую оболочку и язык записи."
    done: false
  - text: "Красный прогон на неверной версии с переведёнными/смешанными подписями и зелёный на текущей сборке, с командой и кодом возврата."
    done: false
  - text: "Кейс записан/обновлён через библиотеку с PX-AC-3, драйвером и границей; R-3 не объявлен подтверждённым без покрытия всех трёх критериев."
    done: false
boardId: task-mxel1v44-aol3q4
nonScope: ["Не менять продукт, запись анализа, state/ и :3080; не менять критерий R-3; не поднимать статус требования вручную."]
owner:
  kind: agent
  label: TESTER
preset: tester
reqId: REQ-357
reqIds: [REQ-357]
resultEvidence: ["Кейс plan-angliyskaya-obolochka-tekst-zapisi-na-yazyke-zapisi: verified, PX-AC-3 (covered PX-AC-1, PX-AC-3), case_gate blockers [], testHashOk true, redSource wrong-product", "Green mxel6y5n-bteyz-1 exit 0, 10/10: Work plan / Requirements / Proven / All initiatives; русские названия записи сохранены", "Red на HEAD (/tmp/pv-plan-head, client.js 4a4f7dba…): mxel6nx8-vosfs-1 exit 1, падает только plan-shell-labels-are-english", "Старые r-3-russkie… и tri-polya… → superseded с причиной и supersededBy; история прогонов сохранена", "R-3 остаётся unverified: прогон покрывает PX-AC-1 и PX-AC-3, раскладку измеряет отдельный кейс"]
resultSummary: "Проверки подписей приведены к решению владельца: новый кейс plan-angliyskaya-obolochka-tekst-zapisi-na-yazyke-zapisi (PX-AC-3, verified) проверяет английские слова оболочки и сохранение языка записи; на HEAD 51a9f5e с русскими подписями падает ровно на plan-shell-labels-are-english, на текущей сборке 10/10. Два противоречащих кейса переведены в superseded с причиной, их история сохранена. R-3 остаётся unverified: прогон покрывает два критерия из трёх."
role: TESTER
scope: [docs/cases/, docs/cases/drivers/]
---

Привести проверки подписей плана к решению владельца от 8 декабря 2026: оболочка английская, критерий R-3/PX-AC-3 изменён, R-3 в записи анализа — unverified. В библиотеке два противоречащих кейса: `r-3-russkie-podpisi-plana-i-odno-sokhranenie-trebovaniya` (source human, unverified, требует русских подписей) и `tri-polya-trebovaniya-sokhranyayutsya-odnim-zaprosom-plan-ri` (stale, последний прогон 7/9 на русских подписях). Привести их в соответствие: старый кейс, требующий русских подписей, не должен оставаться действующим требованием к продукту — обновить его ожидание или пометить заменённым с причиной; действующий кейс должен проверять английские подписи оболочки и текст записи на её языке. Драйвер `pv-inline-save-plan.mjs` обновить под новое ожидание. Снять красный на прошлой версии, где подписи были русскими (HEAD 51a9f5e), и зелёный на текущей сборке. Не объявлять R-3 подтверждённым одним прогоном, если он не покрывает все три критерия; запись анализа не трогать — статус меняет только запись. Записать/обновить кейс через библиотеку, с критерием PX-AC-3, драйвером и границей.
