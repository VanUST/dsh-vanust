---
id: TASK-608
kind: task
title: "Кейсы приёмки для линта поверхности и allowPaths (FR1, FR2, NFR1)"
status: done
revision: 5
createdAt: 2026-12-01T20:07:03.800Z
updatedAt: 2026-12-01T21:11:40.495Z
acceptance:
  - text: "Кейс линта: драйвер подаёт профиль с (а) обещанным, но не выданным токеном и (б) глобальным инструментом, который не называет ни один allow, — ожидает exit 1 и оба имени в отчёте; на текущем дереве exit 0"
    done: false
  - text: "Кейс allowPaths: новый файл в docs/, reports/, .dsh/ проходит без поиска; новый файл кода вне префиксов отказан"
    done: false
  - text: "Оба кейса записаны через case_record с testPath и runCommand и связаны с TASK-603 (task-mx53u1mu-ezb66v)"
    done: false
  - text: "Оба кейса измерены через case_run: red на прошлой версии (git show HEAD) и green на текущем дереве; TEST-строки существуют"
    done: false
  - text: "Драйвер не читает реализацию как оракул: ожидаемый результат взят из требования (FR1/FR2/NFR1)"
    done: false
boardId: task-mx54okps-atbo6z
nonScope: ["не менять profile/cordis.patch.yml и scripts/", "не запускать сервер и не менять развёртывание", "не трогать персоны и политики (P1/P3/P4)"]
owner:
  kind: agent
  label: TESTER
preset: tester
reqIds: [REQ-322, REQ-323, REQ-325]
resultEvidence: ["TEST-140 surface-lint: case docs/cases/surface-lint-names-both-defect-classes-and-the-shipped-profi.json, driver docs/cases/drivers/surface-lint-acceptance.mjs; red mx54yptl-55jtc-1 (wrong-product, /tmp/dsh-head-prompt-surface-1796155865, HEAD 4316b7f) exit 1; green mx54yru3-nt89b-1 exit 0; negative control mx54ynb5-zrb2s-1 exit 1", "TEST-141 allowPaths: case docs/cases/research-first-lets-the-declared-directories-through-and-ref.json, driver docs/cases/drivers/allowpaths-acceptance.mjs; red mx54ywh2-jhq78-1 (declaredPrefixes 0) exit 1; green mx54yy9u-9hfj5-1 exit 0", "case_gate task-mx53u1mu-ezb66v: ok true, blockers [], оба redSource wrong-product, testHashOk true", "state/test/TEST-140.md, state/test/TEST-141.md созданы"]
resultSummary: "Два кейса приёмки для L1 записаны и измерены: TEST-140 (линт: red на копии git HEAD exit 1, green exit 0, пустой профиль exit 2) и TEST-141 (allowPaths: red без конфига, green на текущем дереве); case_gate по TASK-603 зелёный, оба красных wrong-product."
role: TESTER
scope: [docs/cases/, tests/]
---

Написать и измерить кейсы приёмки для L1-изменения (линт поверхности FR1/NFR1 и allowPaths FR2), которых не хватает, чтобы закрыть TASK-603: требование не может быть proven без TEST-строки с красным и зелёным прогонами. Оракул — требование и тексты отказа, не код линта. Красный — против прошлой версии из git HEAD, зелёный — на текущем дереве.
