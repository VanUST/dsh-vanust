---
id: TASK-531
kind: task
title: "Команда обновления проекций состояния"
status: done
revision: 5
createdAt: 2026-11-29T12:04:20.060Z
updatedAt: 2026-11-29T12:09:12.785Z
boardId: task-mx1sk2mm-8oq3fb
chore: true
choreReason: "Критик нашёл блокер: иерархия пуста, потому что проекции устарели, а перегенерировать их из интерфейса нечем — только Reload, который перечитывает тот же устаревший файл."
nonScope: ["Не менять client.js — это следующая задача.", "Не менять формат плана."]
owner:
  kind: agent
  label: BACKEND
  sessionId: cb9ebcbb-b716-4ef9-a4b0-21f5da23a770
preset: backend
resultEvidence: ["Команда /state {\"op\":\"regenerate\"}: первый вызов {ok:true,fresh:false,wrote:true,journal:present,seq:3934,previousSeq:3934,lag:0,generatedAt,fileCount:311}; второй {fresh:true,wrote:false,fileCount:0} — повтор без новых событий ничего не пишет.", "index.json теперь несёт generatedAt и lastSeq; строки REQ — поле initiative у 304 из 304.", "Набор project-state: 50 тестов, pass 50, exit 0; негативный контроль CASE_NEGATIVE_CONTROL=state-regenerate exit 1.", "Кейс komanda-sostoyaniya-regenerate-obnovlyaet-proektsii-i-nazyva: verified, красный mx1sp5v3-odimy-1 exit 1, зелёный mx1sp8ib-us0zs-1 exit 0."]
resultSummary: "Состояние получило команду обновления проекций: она перегенерирует виды, называет ревизию, время и отставание, а повторный вызов без новых событий ничего не пишет; тесты 50/50, кейс verified."
role: BACKEND
scope: [plugins/project-state/lib/core.mjs, plugins/project-state/index.mjs, plugins/project-state/test/]
sessions:
  - sessionId: cb9ebcbb-b716-4ef9-a4b0-21f5da23a770
    label: BACKEND
    role: BACKEND
    status: sleeping
---

Дай панели возможность обновить проекции состояния. Сейчас иерархия пуста, потому что state/views/index.json устарел (поля initiative нет у 304 требований), а из интерфейса проекции перегенерировать нечем: Reload перечитывает тот же файл. Сделай: (1) команду состояния regenerate (или с явным именем вроде views_regenerate), которая через сервис состояния перегенерирует виды и ответит, что сделано; (2) в ответ и в индекс положить ревизию журнала/время генерации, чтобы панель могла показать «виды отстают на N событий»; (3) повторный вызов без новых событий не пишет файлы и говорит, что всё свежее; (4) тесты: команда перегенерирует и добавляет initiative в строку требования; повторный вызов не меняет файлы; при отсутствии журнала отвечает названным состоянием. Верни: имя команды, формат ответа, коды тестов.
