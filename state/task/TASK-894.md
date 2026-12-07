---
id: TASK-894
kind: task
title: "Порог компакции для deepseek-flash по всем пресетам"
status: done
revision: 5
createdAt: 2026-12-06T20:45:54.430Z
updatedAt: 2026-12-06T20:56:44.476Z
boardId: task-mxcb9gul-cgs2fo
chore: true
choreReason: "Владелец требует, чтобы у всех маршрутов deepseek-flash порог компакции был 0.5; нужно измерить фактическое значение по каждому пресету, включая standard и ptc, где в профиле своего блока нет."
owner:
  kind: agent
  label: CONTEXT
  sessionId: 596b3297-6fe1-48ab-9f42-4007c0f288dc
preset: gatherer
resultEvidence: ["Таблица 16 пресетов: 12 китовых — 0.5/524288; четыре харнесса — 0.8/727040", "Резолвер на входных числах продукта"]
resultSummary: "Замер доказал: у пресетов кита flash уже 0.5, у четырёх харнесса — 0.8 из-за отсутствия конфига."
role: CONTEXT
sessions:
  - sessionId: 596b3297-6fe1-48ab-9f42-4007c0f288dc
    label: CONTEXT
    role: CONTEXT
    status: sleeping
---

Измерить фактический порог компакции для маршрута deepseek-official/deepseek-flash по каждому пресету и назвать, где он не 0.5.

Сделай:
1. Разбери profile/cordis.patch.yml: все блоки compaction-basic (12 штук) и их modelPolicies для deepseek-flash.
2. Найди, откуда берётся компакция для пресетов, которых в профиле нет: standard и ptc — пресеты харнесса или профиля? Найди их определение в node_modules/@deepseek-ai/dsh-agent-preset* и их конфиг compaction-basic.
3. Для каждого пресета, который может ходить в deepseek-flash, вычисли разрешённый порог: thresholdRatio и thresholdTokens (формула: минимум из window×ratio и window − резерв ответа − headroom; window возьми из того, что харнесс знает для маршрута).
4. Дай таблицу: пресет → ratio → thresholdTokens → источник (профиль / харнесс по умолчанию).
5. Назови, какие пресеты дают не 0.5, и где именно это задаётся (file:line).

Ничего не менять: только чтение профиля, пакетов и, если нужно, временный прогон в отдельном каталоге.
