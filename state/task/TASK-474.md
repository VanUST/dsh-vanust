---
id: TASK-474
kind: task
title: "H03 — перегенерировать language-rules.json после словаря"
status: done
revision: 7
createdAt: 2026-12-18T13:41:42.685Z
updatedAt: 2026-12-18T13:49:16.678Z
acceptance:
  - text: "node scripts/emit-language-rules.mjs --check — exit 0; node scripts/check-glossary.mjs — exit 0; изменены только три производных language-rules.json; команды/вывод/коды возврата названы."
    done: false
boardId: task-mxt1efwj-d7i3o0
chore: true
choreReason: "Перегенерация производных правил языка после правки словаря терминов; не реализация требования."
nonScope: ["Не менять docs/TERMINOLOGY.md, другие файлы, state/, docs/cases/ и запись анализа; не перезапускать :3080"]
owner:
  kind: agent
  label: BACKEND
preset: backend
resultEvidence: ["node scripts/emit-language-rules.mjs --write → wrote plugins/analysis/language-rules.json and copies, exit 0", "node scripts/emit-language-rules.mjs --check → canonical and copies match the glossary, exit 0", "node scripts/check-glossary.mjs → glossary ok (101 owner words), exit 0", "git status --short показывает только три language-rules.json"]
resultSummary: "language-rules.json перегенерированы штатным генератором (ownerWords 96→101); проверки emit-language-rules --check и check-glossary проходят exit 0; изменены только три производных файла."
role: BACKEND
scope: [plugins/analysis/language-rules.json, plugins/taskboard/language-rules.json, plugins/test-cases/language-rules.json]
---

Перегенерируй plugins/*/language-rules.json штатным скриптом node scripts/emit-language-rules.mjs --write (он обновляет канонический plugins/analysis/language-rules.json и две его копии), затем проверь node scripts/emit-language-rules.mjs --check и node scripts/check-glossary.mjs. Меняй только производные language-rules.json; не меняй словарь, другие файлы, state/ и запись анализа. Верни команды, вывод, коды возврата и что изменилось.
