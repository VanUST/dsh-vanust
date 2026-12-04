---
id: TASK-098
kind: task
title: "Показать матрицу покрытия требований кейсами"
status: done
revision: 17
createdAt: 2026-12-04T10:36:54.497Z
updatedAt: 2026-12-04T16:29:40.830Z
acceptance:
  - text: "Каждое требование видно; отсутствие действующих кейсов выделено; выведенные и заменённые видны как история."
    done: false
  - text: "Старые ссылки разрешаются лишь при единственном совпадении; кейсы без разрешимой связи видны отдельно."
    done: false
  - text: "Виден последний измеренный прогон и его сборка; контрольный отказ и отказ продукта различимы; принятые доказательства и статус требования неизменны."
    done: false
  - text: "Изменения входов учтены без нового события журнала; неполнота отделена от нулевого покрытия."
    done: false
boardId: task-mx8umwpl-gcqwpz
nonScope: ["Не менять рабочий журнал, принятые прогоны, другие вкладки панели, ленту, план, карту дизайна или сервер 3080. Не переупаковывать плагины, которые задача не меняла. Архитектуру и драйвер приёмки не редактировать."]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [REQ-015]
resultEvidence: ["Четыре кейса по одному на критерий, все verified под TASK-098: TEST-065 (C01) lastVerified mx96xr3p-ptpjt-1; c02-staraya-ssylka-… (C02) mx971rb2-09mq3-1; c03-posledniy-izmerennyy-progon-… (C03) mx972ydl-8a0sr-1; c04-obnovlenie-bez-sobytiya-zhurnala-… (C04) mx9744o2-4i7rt-1", "Каждый зелёный: node docs/cases/drivers/t-live-b11.mjs, exit 0, 38 проверок 38 pass / 0 fail; каждый красный: та же команда в /tmp/b11-wrong-product (HEAD bfecaf47, только драйвер), exit 1 по отсутствию матрицы", "case_gate task-mx8umwpl-gcqwpz: ok true, checked 68, blockers [], errors [], четыре кейса в evidence, implementerPreset backend, runBy tester, testHashOk true", "Драйвер 78b8f8b3f47ddcdfd23cda285db525a9a0e40fb3a01764fac534ef8e41f37502; в логе зелёного ядро 0.1.42 tree=archive=loaded 84c75391… и панель 0.1.84 f2849d61…", "Ревью TASK-103: NITS, блокирующих находок нет; проверка отказа до запуска после правки измерена и ловится дрелью (37 pass / 1 fail со снятым фильтром)", "Архивы: test-cases 0.1.53 91a88385…, project-state 0.1.42 7f928881…, panel 0.1.84 b3145dae…, analysis 0.1.35 eb3f25d8…; check-portability 21/21 и make verify exit 0 (сообщено BACKEND)"]
resultSummary: "Матрица покрытия требований кейсами реализована и измерена независимо на итоговых архивах. Ядро состояния собирает отдельную проекцию state/views/coverage.json, панель читает её по запросу; строка — пара «запись анализа + требование» с кейсом, последним измеренным прогоном и отпечатком того же прогона; несвязанные кейсы, непокрытые требования и история видны раздельно; отсутствие или неполнота проекции говорят «недоступна», а не «ноль кейсов». Четыре кейса (по одному на критерий C01–C04) измерены на одном драйвере 78b8f8b3… и одной сборке: зелёные 38/38 exit 0, красные на прежнем продукте exit 1 по отсутствию матрицы. Ревью NITS; вакуумная проверка отказа до запуска заменена настоящей и проверена дрелью."
role: BACKEND
scope: [plugins/project-state/, plugins/project-state-panel/, plugins/analysis/, plugins/test-cases/lib/run-fingerprint.mjs, plugins/test-cases/package.json, scripts/pack-plugin.mjs, scripts/check-portability.mjs, scripts/run-fingerprint-copies.mjs, plugins/cc-dsh-project-state-0.1.41.tgz, plugins/cc-dsh-project-state-0.1.42.tgz, plugins/cc-dsh-project-state-panel-0.1.83.tgz, plugins/cc-dsh-project-state-panel-0.1.84.tgz, plugins/cc-dsh-analysis-0.1.34.tgz, plugins/cc-dsh-analysis-0.1.35.tgz, plugins/cc-dsh-test-cases-0.1.52.tgz, plugins/cc-dsh-test-cases-0.1.53.tgz]
---

В секции панели Tests & trace видны требования без кейсов, кейсы без разрешимой связи и последний измеренный прогон с его сборкой; принятые доказательства остаются отдельными.
