---
id: TASK-790
kind: task
title: "Кейс B-1: каталоги компонентов как поверхность и зелёный прогон"
status: cancelled
revision: 5
createdAt: 2026-12-05T19:14:00.605Z
updatedAt: 2026-12-05T19:22:52.721Z
boardId: task-mxasja9f-gbzyf9
chore: true
choreReason: "Исполнение ARCH-SURFACE-1: архив test-cases пересобран, теперь кейс B-1 должен объявить каталоги компонентов и заново подтвердиться зелёным прогоном."
nonScope: ["plugins/ и tests/ — только запуск, без правок", "docs/cases/ кроме одного файла кейса B-1", "state/, .dsh/, профиль"]
owner:
  kind: agent
  label: TESTER
preset: tester
role: TESTER
scope: [docs/cases/b-1-doska-zakryvaet-zadachu-po-obyavlennym-pravilam-chetyre.json]
---

Подтвердить, что хеш поверхности считает каталог компонента деревом файлов, и закрыть пункт ревью: кейс приёмки B-1 объявляет каталоги допуска и проекции, поэтому правка store.mjs или lib/views.mjs делает его устаревшим; затем заново измерить кейс зелёным прогоном.
