---
id: TASK-823
kind: task
title: "Фикстура b10: подключить шов независимости"
status: done
revision: 6
createdAt: 2026-12-06T11:04:05.795Z
updatedAt: 2026-12-06T11:07:45.532Z
acceptance:
  - text: "tests/b10/bytes.test.mjs снова зелёный; фикстура получает тот же шов независимости, что tests/b1/harness.mjs, а не отключённую проверку"
    done: false
  - text: "Прогон приведён командой и кодом возврата; изменён только tests/b10/bytes.test.mjs"
    done: false
  - text: "Проверка не ослаблена: после правки тот же тест ловит подмену независимого вердикта (если он это уже проверял)"
    done: false
boardId: task-mxbqfwa2-s2qh7f
chore: true
choreReason: "Фикстура теста b10 не получила шов независимости после ARCH-HARNESS-1; это ремонт проверки, не новая возможность."
nonScope: ["Другие тестовые файлы", "plugins/analysis/, plugins/test-cases/, plugins/taskboard/", docs/cases/, "Развёртывание"]
owner:
  kind: agent
  label: BACKEND
preset: backend
resultEvidence: ["До: node --test tests/b10/bytes.test.mjs → tests 2, pass 1, fail 1, AssertionError: [] !== ['bytes/FR1'] на ok.proven, exit 1", "После: та же команда → tests 2, pass 2, fail 0, exit 0", "Шов не резиновый: подмена authorPreset/runBy.preset на backend → tests 2, pass 1, fail 1; после отката 2/2", "git diff --stat → 1 file changed, 43 insertions(+), 8 deletions(-)"]
resultSummary: "Фикстура tests/b10/bytes.test.mjs получила тот же шов независимости, что tests/b1/harness.mjs (runVerdictOf как independence): кейс с полным происхождением, контрольным отказом и основание требования по документу. Тест зелёный (2/2), при подмене вердикта на исполнителя снова падает."
role: BACKEND
scope: [tests/b10/bytes.test.mjs]
---

Вернуть зелёный tests/b10/bytes.test.mjs: его фикстура не получила шов независимости после ARCH-HARNESS-1, поэтому запись анализа не подтверждает требование. Подключить тот же шов, что в tests/b1/harness.mjs, и доказать прогоном, не ослабляя проверку.
