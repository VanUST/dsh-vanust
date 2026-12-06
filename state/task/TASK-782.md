---
id: TASK-782
kind: task
title: "Кейс B-1: поверхность допуска и проекции"
status: cancelled
revision: 7
createdAt: 2026-12-05T18:45:30.893Z
updatedAt: 2026-12-05T19:10:53.255Z
boardId: task-mxariut4-9n7pdl
chore: true
choreReason: "Ревью (пункт 1) требует включить в поверхность кейса файлы допуска и проекции: сейчас изменение гейта или проекции не помечает кейс B-1 устаревшим, и зелёный прогон может относиться к уже изменённому коду."
nonScope: ["plugins/ и scripts/ — только чтение и хэширование как поверхностей", "docs/cases/ кроме одного файла кейса B-1", "state/, .dsh/"]
owner:
  kind: agent
  label: TESTER
preset: tester
role: TESTER
scope: [docs/cases/b-1-doska-zakryvaet-zadachu-po-obyavlennym-pravilam-chetyre.json]
---

Сделать кейс приёмки B-1 чувствительным к изменению кода допуска и проекции: добавить в его объявленную поверхность файлы гейта закрытия, записи доказательства и проекций, затем заново измерить кейс зелёным прогоном и оставить его подтверждённым.
