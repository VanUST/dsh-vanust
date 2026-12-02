---
id: TASK-611
kind: task
title: "OOM в context-budget: make verify не завершается"
status: done
revision: 5
createdAt: 2026-12-01T20:58:04.943Z
updatedAt: 2026-12-01T21:03:49.476Z
boardId: task-mx56i6e3-83phuq
chore: true
choreReason: "Дефект скрипта: context-budget убивает процесс OOM на сторе 17 МБ и блокирует make verify для всего дерева."
nonScope: ["персоны и политики — закрыты", "FR3 таблица брифа — ждёт", "маршрут ролей — в review", "перезапуск сервера"]
owner:
  kind: agent
  label: BACKEND
preset: backend
resultEvidence: ["scripts/session/session-log.mjs — decodeSession + frameEnd: кадр декодируется из своего среза, а не из суффикса до конца файла", "причина: старый decodeSession на сессии 314 кадров давал 308 353 441 символ при истинном логе 1 911 617 (×170) и N перекрывающихся копий остатка", "после: context-budget exit 0, 1,10 с, пик RSS 254 428 КБ; make verify целиком exit 0, 4,26 с, пик 247 328 КБ; прежде OOM-kill при anon-rss 12 539 516 КБ", "корректность: обход кадров 314/314, unbounded 0, end!=nextMagic 0; текст побайтово равен полному тексту zstd на двух больших сессиях (sha1 совпали)", "бюджет: tools 48, schema 65 839, system 44 282, verdict WARN — те же; remindersBytes 28 955 → 5 791 (старое число суммировало повторы суффиксов; правило не менялось)"]
resultSummary: "OOM устранён в общем ридере журналов: decodeSession декодировал суффикс файла на каждый кадр, отсюда квадрат по памяти (12,5 ГБ → OOM). Теперь границы кадра вычисляются обходом формата, каждый кадр — из своего среза; пик 254 МБ, make verify целиком exit 0. remindersBytes исправлен 28 955 → 5 791 (старое число суммировало повторы), правило бюджета не менялось."
role: BACKEND
scope: [scripts/context-budget.mjs, scripts/session/]
---

Починить OOM в scripts/context-budget.mjs: на сторе из 26 сессий (17 МБ) процесс вырастает до ~12,5 ГБ RSS и убивается ядром, из-за чего make verify не завершается. Причина — в скрипте; сессии не трогать. Доказать: пик RSS ограничен (измерить), make verify проходит целиком с exit 0, цифры бюджета не изменились.
