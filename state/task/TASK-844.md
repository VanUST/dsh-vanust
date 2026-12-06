---
id: TASK-844
kind: task
title: "Свежие прогоны шести кейсов HARNESS-REVIEW после изменения plugins/analysis/"
status: done
revision: 6
createdAt: 2026-12-06T16:09:56.723Z
updatedAt: 2026-12-06T16:13:09.975Z
boardId: task-mxc1erh3-2of593
nonScope: ["Продуктовый код plugins/ и scripts/ — только чтение и запуск", "Записи кейсов и драйверы не переписывать (case_run сам пишет run.json/поля прогона)", "docs/analysis/, state/ — только чтение", "Развёртывание, перезапуск, установка пакетов", "Задачи не закрывать"]
owner:
  kind: agent
  label: TESTER
preset: tester
reqIds: [REQ-346, REQ-347, REQ-348, REQ-349, REQ-350]
resultEvidence: ["Зелёные 16:10Z: osnovanie — mxc1f4g7-u7n8t-1 (exit 0, verified, R1-AC-1..3); nezavisimyy — mxc1f7pn-rsdgh-1 (exit 0, R2-AC-1..4, R5-AC-2); matritsa — mxc1fb0y-bgo1u-1 (exit 0, R5-AC-1); r-5 — mxc1fdvg-lm0p9-1 (exit 0, R5-AC-1..3)", "Красные: poverkhnost-katalog — mxc1flik-ephqp-1 (exit 1, failing); zakrytie-soseda — mxc1foqv-z0af5-1 (exit 1, failing); причина — драйверы ждут отказа установленной сборки, а после 15:13Z она побайтово равна исправленному исходнику", "case_gate task-mxbp642f-wv7n9y и task-mxbowb6y-spjf2s — blockers пусты, stale нет; task-mxbxpnrh-6fgi9o — evidence пуст, blockers пуст", "Дефект стенда вынесен в task-mxc1hk0o-eu7721 (TESTER, reuse того же сида)"]
resultSummary: "Шесть кейсов HARNESS-REVIEW перезапущены 16:10Z через case_run на текущем дереве: четыре verified (основание, независимость, покрытие, R-5), две красные из-за контрольного стенда, а не продукта — драйверы ждут отказа старой установленной сборки, которая теперь совпадает с исправленным исходником. Дефект стенда передан в task-mxc1hk0o-eu7721; кейсы, драйверы и продукт не менялись."
role: TESTER
scope: [docs/cases/]
---

Перемерить шесть кейсов приёмки HARNESS-REVIEW на текущем дереве через case_run, потому что их поверхность plugins/analysis/ изменилась после прогонов 14:39Z и библиотека кейсов объявила их stale. Вернуть id кейсов, новые runId, коды возврата, статусы и покрытые критерии; красный — с названным дефектом, без исправления продукта.
