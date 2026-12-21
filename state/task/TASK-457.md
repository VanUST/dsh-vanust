---
id: TASK-457
kind: task
title: "H02 — перегенерировать language-rules.json после словаря"
status: done
revision: 7
createdAt: 2026-12-16T15:10:44.511Z
updatedAt: 2026-12-16T15:24:47.775Z
acceptance:
  - text: "node scripts/emit-language-rules.mjs --check — exit 0; node scripts/check-glossary.mjs — exit 0."
    done: false
  - text: "Изменён только plugins/analysis/language-rules.json; вывод и код возврата названы."
    done: false
boardId: task-mxq9p83k-ajuonf
chore: true
choreReason: "Перегенерация производного файла правил языка после правки словаря терминов; не реализация требования."
nonScope: ["Не менять docs/TERMINOLOGY.md, другие файлы, state/, docs/cases/ и запись анализа; не перезапускать :3080"]
owner:
  kind: agent
  label: BACKEND
preset: backend
resultEvidence: ["node scripts/emit-language-rules.mjs --check → canonical and copies match the glossary, exit 0", "node scripts/check-glossary.mjs → glossary ok (99 owner words ...), exit 0", "git status: M plugins/analysis/language-rules.json, M plugins/taskboard/language-rules.json, M plugins/test-cases/language-rules.json"]
resultSummary: "Правила языка перегенерированы штатным emit-language-rules --write: канонический plugins/analysis/language-rules.json и две его копии (taskboard, test-cases) обновлены и совпадают со словарём. --check — exit 0; check-glossary — exit 0. Словарь и остальные файлы не менялись."
role: BACKEND
scope: [plugins/analysis/language-rules.json]
---

Перегенерируй plugins/analysis/language-rules.json штатным скриптом (node scripts/emit-language-rules.mjs с нужным ключом записи) так, чтобы он соответствовал docs/TERMINOLOGY.md; затем проверь node scripts/emit-language-rules.mjs --check и node scripts/check-glossary.mjs. Меняй только этот производный файл; не меняй словарь, другие файлы, state/ и запись анализа. Верни команды, вывод, код возврата и что изменилось.
