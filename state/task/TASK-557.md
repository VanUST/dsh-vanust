---
id: TASK-557
kind: task
title: "DOCS — обновить контракты ARCHITECTURE под ARCH-H-21 и H12/R-H41–R-H47"
status: review
revision: 6
createdAt: 2026-12-21T10:59:00.889Z
updatedAt: 2026-12-21T13:35:09.012Z
acceptance:
  - text: "docs/ARCHITECTURE.md отражает актуальные контракты H07/H08 и H12-границу, не противоречит ARCH-H-21 и коду; docs checks проходят; названо что не проверено."
    done: false
boardId: task-mxx5wqs0-pq14z2
chore: true
choreReason: "Обновление действующей архитектурной документации под уже записанное решение ARCH-H-21 и дополнения плана; не новый продукт."
nonScope: ["Не менять код плагинов, profile/, state/, docs/analysis/, :3080", "Не переписывать историю и не включать H12; S-9 оставить без изменения"]
owner:
  kind: agent
  label: DOCS
preset: docs
role: DOCS
scope: [docs/ARCHITECTURE.md, docs/GUIDE.md]
---

Обновить docs/ARCHITECTURE.md по ARCH-H-21 и дополнению архитектора Astra: контракты CT-SESSION/CT-BRIEF/CT-PLAN (ask с taskId, reply reviewed/remarks, измерение изменённых файлов таскбордом, architect_answer_stale, запись review в общий журнал, доля по уникальным текущим версиям, operationId/eid истории удаления), владельцы истории/ревью/службы документов, /docs clipboard/overview и sandbox Overview, старые карты не удаляются, S-9 не менять. Уточнить, что H12/новый режим не включён и требует согласования R-H26 AC1/H04 rev6/ARCH-H-8/ARCH-H-10. Сохранить структуру и проверить docs checks; не менять код, план, запись анализа, state, :3080. Если контракт в GUIDE.md дублирует изменённое — поправить и его, но без второго описания.
