---
id: TASK-628
kind: task
title: "H02/H03 — подтвердить R-H02, R-H04, R-H05 существующими кейсами"
status: done
revision: 7
createdAt: 2026-12-22T11:23:15.497Z
updatedAt: 2026-12-22T11:28:45.862Z
acceptance:
  - text: "Названы runId, exit code, revision/status кейсов, verdicts и что не проверено."
    done: false
boardId: task-mxym7rxh-2thv8j
chore: true
choreReason: "Уточнение покрытия критериев и повторные прогоны существующих кейсов H02/H03 для доказательства R-H02, R-H04, R-H05."
nonScope: ["Не менять продукт, драйверы, profile, production state/docs, :3080; не выводить секреты", "Не заявлять покрытие критерия, которого драйвер не проверяет"]
owner:
  kind: agent
  label: TESTER
preset: tester
resultEvidence: ["case_run green: mxymaxqv-fi8dw-1 (H02), mxymbk32-ba28q-1 (H04), mxymbug4-0zisn-1 (H05), exit 0", "case_get: H02 rev 9, H04 rev 33, H05 rev 34, все verified, coveredCriterionIds [AC-1,AC-2]", "analysis_intake prove -> rev 132: R-H02, R-H04, R-H05 status proven", "драйверы не менялись; CASE_SUMMARY в rights/versions пишет только один критерий — при следующем case_run покрытие сбросится"]
resultSummary: "R-H02, R-H04, R-H05 подтверждены: покрытие AC-1/AC-2 проверено по коду драйверов (transition.mjs — перенос, повтор, возврат; rights.mjs — без источника и отказ агенту-автору; versions.mjs — stale-просмотр, повтор, пустой список), кейсы переизмерены зелёными прогонами (mxymaxqv-fi8dw-1, mxymbk32-ba28q-1, mxymbug4-0zisn-1), verdicts записаны; analysis_intake prove — rev 132, все три proven."
role: TESTER
scope: [docs/cases/h02-perenos-starogo-proekta-sokhranyaet-identifikatory-ssylk.json, docs/cases/h03-prava-i-soglasie-vladeltsa-avtor-ne-soglasuet-agent-ne-p.json, docs/cases/h03-versii-i-itog-vladeltsa-staryy-prosmotr-i-smena-sborki-n.json]
---

Проверить и подтвердить три требования существующими кейсами без изменения продукта. 1) R-H02, кейс h02-perenos-starogo-proekta-sokhranyaet-identifikatory-ssylk (driver docs/cases/h02-model/transition.mjs): драйвер проверяет AC-1 (перенос сохраняет идентификаторы/ссылки/историю) и AC-2 (повтор ничего не дублирует, возврат проверен на копии); запись заявляет только AC-1. Убедиться по коду драйвера, что AC-2 действительно проверяется, затем case_update с актуальной revision добавить coveredCriterionIds ["AC-1","AC-2"], выполнить case_run green на текущем workspace, записать case_verify verdict R-H02 на новый run. 2) R-H04, кейс h03-prava-i-soglasie-vladeltsa-avtor-ne-soglasuet-agent-ne-p (driver docs/cases/h03-consent/rights.mjs): проверить AC-1 (документ без источника виден, но принять нельзя) и AC-2 (автор не может согласовать); если оба проверяются, обновить coveredCriterionIds ["AC-1","AC-2"], green, verdict R-H04. 3) R-H05, кейс h03-versii-i-itog-vladeltsa-staryy-prosmotr-i-smena-sborki-n (driver docs/cases/h03-consent/versions.mjs): проверить AC-1 (устаревший просмотр не пишет) и AC-2 (повтор не возрождает отклонённое, отсутствие пункта не удаляет); если оба проверяются, обновить coveredCriterionIds ["AC-1","AC-2"], green, verdict R-H05. Ничего не выдумывать: если драйвер не проверяет критерий, не добавлять его и назвать пробел. Не менять байты драйверов и продукт; только case_update (coveredCriterionIds), case_run green, case_verify. Вернуть runId и exit code каждого, revision/status, verdicts, что не проверено; :3080/state/profile не менять.
