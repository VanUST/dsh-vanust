---
id: TASK-383
kind: task
title: "Отказ board_limit: назвать причину — долг проверки и minimal viable change"
status: done
revision: 10
createdAt: 2026-11-27T22:29:58.555Z
updatedAt: 2026-12-07T10:00:01.334Z
acceptance:
  - text: "Отказ `board_limit` объясняет **причину**: предел существует, чтобы не копить долг проверки — каждое изменение должно быть доказано рабочим до начала следующего (minimal viable change); больше десяти незакрытых задач означает накопление непроверенной работы, а не прогресс."
    done: false
  - text: "Отказ называет обе цифры: сколько всего незакрытых и сколько из них ждут приёмки (статус `review`), плюс предел и разрешённые роли."
    done: false
  - text: "Текст правила в политике корневого агента говорит то же: причина (долг проверки, minimal viable change) и что предел считается по незакрытым, а число ждущих приёмки показывается отдельно."
    done: false
  - text: "Тест red-first: до правки новый случай «отказ называет причину и число ждущих приёмки» падает, после — проходит; прежние шесть случаев остаются зелёными."
    done: false
  - text: "Гейты зелёные: `make test ONLY=orchestrator`, `make verify`; сборка orchestrator пересобрана (следующая после 0.1.81) и побайтно равна исходникам."
    done: false
  - text: "Изменение закоммичено по явным путям и запушено; `git ls-remote origin refs/heads/main` равно `git rev-parse HEAD`, обе строки процитированы; дерево чистое."
    done: false
  - text: "Ничего не установлено в профиль, сервер не перезапускался."
    done: false
boardId: task-mwzk0xff-m7tht2
chore: true
choreReason: "Прямое указание владельца: отказ должен называть причину — долг проверки и принцип минимального проверенного изменения."
nonScope: ["Не менять предел и роли.", "Не трогать доску, taskboard и другие плагины.", "Не устанавливать сборки и не перезапускать сервер."]
owner:
  kind: agent
  label: BACKEND
  sessionId: 92878f18-48d0-4b9d-a788-0c3a12d51957
preset: backend
resultEvidence: ["Отказ называет причину: «The limit is about verification debt, not throughput: each change must be proved working before the next one starts (minimal viable change)… work piling up unproven, not progress» (:985).", "Обе цифры: 11 незакрытых, из них 3 ждут приёмки; счёт из того же taskboard.list({ chatId }).", "Red-first: 5 проходов / 2 падения → 7/7 (exit 0), прежние шесть случаев зелёные.", "Прогон на тарболе 0.1.82: отказ с обеими цифрами (create=0 start=0), attach разрешён (start=1).", "make test ONLY=orchestrator 9/9, make verify 20/20, exit 0; сборка 0.1.82 be735613… побайтно равна исходникам.", "Коммит e8317eb (14 файлов) запушен: ls-remote = rev-parse HEAD = e8317eb4…; git status пуст."]
resultSummary: "Отказ `board_limit` объясняет причину: предел защищает от долга проверки — каждое изменение доказывается рабочим до начала следующего (minimal viable change). Отказ называет и число ждущих приёмки. Red-first 5/2 → 7/7, гейты 9/9 и 20/20, сборка 0.1.82, коммит e8317eb запушен."
role: BACKEND
scope: [plugins/orchestrator/, /tmp/push/]
sessions:
  - sessionId: 92878f18-48d0-4b9d-a788-0c3a12d51957
    label: BACKEND
    role: BACKEND
    status: sleeping
---

Добавить в отказ `board_limit` причину: предел защищает от долга проверки — каждое изменение должно быть доказано рабочим до начала следующего (minimal viable change), а больше десяти незакрытых задач означает накопление непроверенной работы. Отказ называет, сколько задач ждут приёмки. Затем собрать, закоммитить и запушить.
