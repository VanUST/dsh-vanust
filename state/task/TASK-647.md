---
id: TASK-647
kind: task
title: "R-H57/R-H60 — proof-guard: не читать все отслеживаемые файлы при каждом bash"
status: done
revision: 8
createdAt: 2026-12-22T13:22:42.385Z
updatedAt: 2026-12-22T13:34:03.032Z
acceptance:
  - text: "Названы diff, тесты, замер времени/памяти на репозитории с большим файлом и что не проверено."
    done: false
boardId: task-mxyqhde6-nvwqfv
nonScope: ["Не менять profile, state, project-state, analysis, taskboard, panel, docs и :3080; не выводить секреты", "Не делать аудит слепым к изменениям крупных файлов"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [R-H57, R-H60]
resultEvidence: ["node --test plugins/proof-guard/test/*.test.mjs -> tests 17 pass 17 fail 0", "node scripts/chain-proof.mjs -> chain-proof: all observations hold exit 0", "замер old 960.3 ms / maxRss 315.1 MB vs new 10.2 ms / 59.2 MB на репозитории 201 файл с 256 МБ", "case h17-... verified rev4, coveredCriterionIds AC-1/AC-2/AC-3; case_gate task-mxyqhde6-nvwqfv ok true", "node docs/cases/h17-proof-guard/manifest.mjs -> exit 0 mxyqu3hs-sf2un-1; red -> exit 1 mxyqtyt5-xw6f8-1"]
resultSummary: "proof-guard productManifest переделан: чистые отслеживаемые файлы берут blob-хеш из git-индекса, грязные хеширует git hash-object без чтения в Node; исключения и лимит 4000 сохранены; тесты 17/17, chain-proof ok; замер на 201 файле с 256 МБ бинарником: 960 мс/323 МБ -> 10 мс/61 МБ; независимый кейс H17 verified rev4 (red 24b1d004 mxyqtyt5-xw6f8-1, green mxyqu3hs-sf2un-1); R-H57 и R-H60 доказаны."
role: BACKEND
scope: [plugins/proof-guard/]
---

Устранить причину высокой нагрузки CPU и OOM: @cc/dsh-proof-guard productManifest (plugins/proof-guard/lib/policy.mjs:347-369) читает целиком каждый отслеживаемый файл (readFileSync+sha256) до и после каждого bash/pwsh роли tester; в autolabel_pipeline это 2832 файла, 2.88 ГБ, включая 11 файлов detector/models (2.79 ГБ), ~10 с и скачок памяти на главном потоке на каждый проход. Переделать снимок так, чтобы неизменённые файлы не читались содержимым в Node: использовать git (например, `git ls-files -s` для индексных blob-хешей чистых файлов и `git diff --raw -z`/аналог для рабочего дерева изменённых файлов, либо другой git-путь без чтения всех файлов), сохранив обнаружение изменений, сделанных shell-командой между pre и post (в т.ч. изменение уже грязного файла), исключения state/.dsh/docs/cases/test/tests и лимит 4000. Не уменьшать слепую зону аудита: изменения отслеживаемых файлов (включая крупные бинарные) должны обнаруживаться; крупные файлы не должны читаться в память Node целиком. Добавить/обновить тесты proof-guard: чистый большой файл не читается содержимым, изменение файла shell-командой ловится, старая логика не ломается. Запустить тесты пакета/proof; вернуть diff, команды/вывод/коды, замер на временном репозитории с большим файлом (время/память) и что не проверено. Не менять profile, state, product plugins кроме proof-guard и :3080; не выводить секреты.
