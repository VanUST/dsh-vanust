---
id: TASK-829
kind: task
title: "Проверка исправления: каталог компонента хешируется деревом, свежий прогон не устаревший"
status: done
revision: 6
createdAt: 2026-12-06T12:21:28.628Z
updatedAt: 2026-12-06T16:19:47.504Z
acceptance:
  - text: "Красный измерен на установленной сборке analysis 0.1.44 (абсолютный путь к %DSH_HOME%\\profiles\\web\\node_modules\\@cc\\dsh-analysis\\store.mjs): тот же сценарий даёт evidence_drift для свежего прогона, чья поверхность — каталог plugins/analysis/"
    done: false
  - text: "Зелёный измерен на исправленном исходнике plugins/analysis/store.mjs: тот же сценарий подтверждает требование (proven) и пишет доказательство с runId"
    done: false
  - text: "Оба прогона — через один и тот же фикстур в отдельном временном каталоге; команды и коды возврата приведены"
    done: false
  - text: "Ничего не перезапускалось и не устанавливалось; продуктовый код не менялся (тестировщик пишет только свой драйвер и фикстуры)"
    done: false
  - text: "Если сценарий нельзя собрать честно (нужен живой сервер или доска) — названа причина и точное ограничение"
    done: false
boardId: task-mxbt8y0l-2mw1c2
nonScope: ["Перезапуск и установка", "Продуктовый код плагинов", "state/ и docs/analysis/", "Существующие кейсы и драйверы"]
owner:
  kind: agent
  label: TESTER
preset: tester
reqIds: [REQ-347]
resultEvidence: ["Кейс poverkhnost-katalog-kheshiruetsya-derevom-svezhiy-progon-ne: green mxc1o692-d39sa-1 (exit 0, verified, DRIFT-1/DRIFT-2), red mxc1nxzz-q4zkv-1 (exit 1: DRIFT-1 проходит с evidence_drift, DRIFT-2 падает на замороженном wrong-product)", "Драйвер t-accept-surface-directory.mjs берёт store из docs/cases/fixtures/pre-fix-analysis/, живой профиль не читает", "Прежние прогоны 12:22Z и 14:22Z (mxbtb0hj-wtchu-1) подтверждали тот же сценарий на установленной 0.1.44 и исправленном исходнике"]
resultSummary: "Исправление доказано: поверхность-каталог хешируется деревом, свежий успешный прогон не считается устаревшим. Кейс перемерен на замороженном wrong-product (red mxc1nxzz-q4zkv-1) и на текущем дереве (green mxc1o692-d39sa-1, verified); живой профиль драйвер больше не читает."
role: TESTER
scope: [docs/cases/]
---

Доказать исправление дефекта записи анализа без перезапуска: при закрытии она сверяла поверхность кейса собственной функцией, читавшей каталог как файл, и объявляла свежий прогон устаревшим (evidence_drift). Собрать один фикстур (запись анализа + кейс с поверхностью-каталогом plugins/analysis/ + зелёный run.json) и прогнать его дважды: на установленной сборке 0.1.44 (ожидается evidence_drift) и на исправленном исходнике plugins/analysis/store.mjs (ожидается proven и доказательство). Ничего не перезапускать и не устанавливать.
