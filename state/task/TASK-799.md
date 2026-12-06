---
id: TASK-799
kind: task
title: "Пересобрать архивы analysis, project-state и panel"
status: done
revision: 5
createdAt: 2026-12-05T20:05:47.539Z
updatedAt: 2026-12-05T20:08:28.940Z
boardId: task-mxaudvq2-ylbnkd
nonScope: ["plugins/*/lib, *.mjs, тесты — уже изменены, не трогать", "docs/cases/ — отдельная задача", "state/, .dsh/, профиль, сервер"]
owner:
  kind: agent
  label: DEVOPS
preset: devops
reqIds: [REQ-336]
resultEvidence: ["node scripts/pack-plugin.mjs --dir plugins/analysis → 0.1.42 -> 0.1.43, sha256 0d10a83b…, exit 0", "--dir plugins/project-state → 0.1.50 -> 0.1.51, sha256 1ad9fcbc…, exit 0", "--dir plugins/project-state-panel → 0.1.87 -> 0.1.88, sha256 8b6ccfa2…, exit 0", "node scripts/check-portability.mjs → 22/22, exit 0; до упаковки 21/22 tarball:matches-source", "Побайтовая сверка: 6/9/3 файлов архивов равны источнику, exit 0"]
resultSummary: "Три архива пересобраны и совпадают с источником: analysis 0.1.43, project-state 0.1.51, project-state-panel 0.1.88; 22/22 проверки портируемости, старые удалены. Сервер и профиль не тронуты."
role: DEVOPS
scope: [plugins/analysis/package.json, "plugins/cc-dsh-analysis-*.tgz", plugins/project-state/package.json, "plugins/cc-dsh-project-state-*.tgz", plugins/project-state-panel/package.json, "plugins/cc-dsh-project-state-panel-*.tgz"]
---

Пересобрать архивы трёх плагинов, изменённых решением ARCH-LINKS-1 (analysis, project-state, project-state-panel), чтобы дерево было консистентно: check-portability сравнивает архивы с источником, а без пересборки tarball:matches-source красный.
