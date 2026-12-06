---
id: TASK-776
kind: task
title: "Убрать случайные файлы: картинки в корне и пять каталогов"
status: done
revision: 6
createdAt: 2026-12-05T18:18:17.762Z
updatedAt: 2026-12-05T18:20:17.004Z
acceptance:
  - text: "AC-1: до удаления — список картинок в корне (`Get-ChildItem -File C:\\dsh-kit -Include *.png,*.jpg,*.jpeg,*.gif,*.webp,*.bmp,*.svg`) и для каждого признак «в git или нет» (`git ls-files --error-unmatch <путь>`); список приведён"
    done: false
  - text: "AC-2: перечисленные каталоги найдены и удалены: `ustimov_635`, `work/ceilometer`, `work/brucellosis`, `sheets`, `design_audit`/`design-audit` (то, что реально существует); для каждого — `Test-Path` → `False` после удаления"
    done: false
  - text: "AC-3: картинки в корне удалены; если какая-то была в git — удаление закоммичено отдельным коммитом (только эти пути), иначе только рабочее дерево"
    done: false
  - text: "AC-4: ничего другого не удалено: `git status --short` не содержит неожиданных путей, а `reports/`, `docs/`, `plugins/`, `scripts/`, `state/` целы"
    done: false
  - text: "AC-5: прочие каталоги в корне перечислены для сверки (`Get-ChildItem -Directory C:\\dsh-kit`), чтобы владелец видел, что осталось"
    done: false
boardId: task-mxaqjzj6-2o99ga
chore: true
choreReason: "Владелец просит убрать случайно попавшие в репозиторий файлы: картинки в корне и пять каталогов; это уборка рабочего дерева."
nonScope: ["не трогать `reports/`, `docs/`, `plugins/`, `scripts/`, `profile/`, `state/`, `.git`", "не удалять другие каталоги и файлы", "не пушить в удалённый репозиторий"]
owner:
  kind: agent
  label: BACKEND
preset: backend
resultEvidence: ["`Get-ChildItem -File C:\\dsh-kit\\* -Include *.png,*.jpg,*.jpeg,*.gif,*.webp,*.bmp,*.svg` → 149 файлов (25 265 553 B), каждый `git ls-files --error-unmatch` → untracked; контрольный `git ls-files` по этим расширениям → пусто", "`Test-Path` после удаления → `False` для `ustimov_635`, `work\\ceilometer`, `work\\brucellosis`, `sheets`, `design-audit`", "`git status --short` после чистки: только прежние чужие `state/` и неотслеживаемые пути; `reports`, `docs`, `plugins`, `scripts`, `profile`, `state`, `.git` → `Test-Path` True"]
resultSummary: "Из корня `C:\\dsh-kit` удалено 149 картинок (≈25,3 МБ) и пять каталогов — `ustimov_635`, `work\\ceilometer`, `work\\brucellosis`, `sheets`, `design-audit` (≈143 МБ); всё было неотслеживаемым, поэтому коммита нет. `reports/`, `docs/`, `plugins/`, `scripts/`, `profile/`, `state/` целы."
role: BACKEND
scope: ["прочее: удаление файлов и каталогов в `C:\\dsh-kit` по списку владельца"]
---

Убрать случайно попавшие в репозиторий файлы: удалить все картинки в корне `C:\\dsh-kit` и каталоги `ustimov_635`, `work/ceilometer`, `work/brucellosis`, `sheets`, `design_audit`/`design-audit`; предварительно показать, что удаляется и что из этого отслеживается git; удаление отслеживаемого закоммитить отдельным коммитом (без пуша), остальное удалить с диска.
