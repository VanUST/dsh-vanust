---
id: TEST-330
kind: test
title: "H01: сохранённые замеры показывают этапы, полное время и сверку повтора без проверки текущего :3080"
status: verified
revision: 10
createdAt: 2026-12-22T17:01:48.724Z
updatedAt: 2026-12-24T09:55:38.540Z
authorRole: tester
caseId: h01-sokhranennye-zamery-pokazyvayut-etapy-polnoe-vremya-i-sv
command: "node docs/cases/h01-baseline/acceptance.mjs"
evidenceRefs: [mxyybrvt-4sbvl-1:red:fail, mxyybvri-o4ryk-1:green:fail, mxyyc5ar-u9hf6-1:red:fail, mxyyc7y6-qju3b-1:green:pass, mxyye48c-e9aex-1:green:pass, my1dyvr6-kjm94-1:green:pass]
frozenHash: 73d212c2877bf7ec43c6bbe704a25652464497f822dd32ca6097054d3a3b7afc
reqId: R-H01
testPath: docs/cases/h01-baseline/acceptance.mjs
---

R-H01 AC-1/AC-2 и R-H21 AC-1/AC-2/AC-3: сохранённая запись H01 описывает один объём, версию и среду; этапы запуска, короткого и длинного чата и полное время без двойного счёта параллельной работы; пропущенный замер записан null с причиной, не нулём; повторная сверка не менее 25 метрик; потенциальная экономия (N−1)×подготовка записана отдельной формулой и не выдана за измерение; baseline и repeat сняты на одном развёртывании по самой записи.
