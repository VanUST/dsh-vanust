---
id: TASK-787
kind: task
title: "Кейс B-1: каталоги компонентов как поверхность и зелёный прогон"
status: cancelled
revision: 5
createdAt: 2026-12-05T19:10:50.834Z
updatedAt: 2026-12-05T19:14:04.259Z
boardId: task-mxasffyn-ltr82l
chore: true
choreReason: "Исполнение решения ARCH-SURFACE-1: независимо измерить хеш каталога и сделать кейс B-1 чувствительным к правке допуска и проекции через каталоги компонентов, затем заново измерить кейс."
nonScope: ["plugins/ и tests/ — только запуск, без правок", "docs/cases/ кроме одного файла кейса B-1", "state/, .dsh/, профиль"]
owner:
  kind: agent
  label: TESTER
preset: tester
role: TESTER
scope: [docs/cases/b-1-doska-zakryvaet-zadachu-po-obyavlennym-pravilam-chetyre.json]
---

Независимо подтвердить, что хеш поверхности считает каталог компонента деревом файлов, и закрыть пункт ревью: кейс приёмки B-1 объявляет каталоги допуска и проекции, поэтому правка store.mjs или lib/views.mjs делает его устаревшим; затем заново измерить кейс зелёным прогоном.
