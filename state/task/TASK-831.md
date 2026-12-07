---
id: TASK-831
kind: task
title: "Проверка: закрытие задачи с несколькими требованиями не блокирует соседний прогон"
status: done
revision: 6
createdAt: 2026-12-06T14:26:26.994Z
updatedAt: 2026-12-06T16:19:48.804Z
acceptance:
  - text: "Красный на установленной сборке analysis 0.1.44 (абсолютный путь к %DSH_HOME%\\profiles\\web\\node_modules\\@cc\\dsh-analysis\\store.mjs): закрытие задачи, связанной с R-1 и R-2, с двумя прогонами (по одному на требование) отклоняется case_criterion_required"
    done: false
  - text: "Зелёный на исправленном исходнике plugins/analysis/store.mjs: тот же фикстур принимает оба прогона, пишет доказательство для каждого требования и подтверждает оба"
    done: false
  - text: "Один и тот же фикстур в обоих сценариях: задача в трассировке двух требований, кейс A покрывает R1-AC-1..2, кейс B — R2-AC-1..2, оба linkedTaskId = задача, runBy tester"
    done: false
  - text: "Приведены команды, коды возврата и id кейса/прогона; ничего не перезапускалось и не устанавливалось"
    done: false
  - text: "Если фикстур нельзя собрать честно — названа причина и ограничение"
    done: false
boardId: task-mxbxpnrh-6fgi9o
nonScope: ["Перезапуск и установка", "Продуктовый код (кроме чтения)", "state/, docs/analysis/", "Существующие кейсы"]
owner:
  kind: agent
  label: TESTER
preset: tester
reqIds: [REQ-346, REQ-347]
resultEvidence: ["Кейс zakrytie-zadachi-s-dvumya-trebovaniyami-progon-soseda-ne-blo: green mxc1pd25-2yp03-1 (exit 0, verified, SIB-1/SIB-2), red mxc1pabn-b42qi-1 (exit 1: SIB-1 проходит с case_criterion_required, SIB-2 падает на замороженном wrong-product)", "Драйвер t-accept-sibling-criteria.mjs берёт store из docs/cases/fixtures/pre-fix-sibling/, живой профиль не читает", "Прежний прогон 14:27Z (mxbxqyi4-zy6ww-1) подтверждал тот же сценарий на установленной 0.1.44 и исправленном исходнике"]
resultSummary: "Исправление доказано: закрытие задачи с двумя требованиями не блокирует соседний прогон, каждое требование получает свой runId. Кейс перемерен на замороженном wrong-product (red mxc1pabn-b42qi-1) и на текущем дереве (green mxc1pd25-2yp03-1, verified)."
role: TESTER
scope: [docs/cases/]
---

Доказать исправление правила критерия при закрытии без перезапуска. Сейчас задача, связанная с несколькими требованиями, не может закрыться: запись анализа видит прогон соседнего требования как сломанную связь и отказывает case_criterion_required. Правка в исходнике пропускает такой прогон. Собрать один фикстур (задача в трассировке R-1 и R-2, по одному зелёному прогону на требование) и прогнать recordEvidence дважды: установленная 0.1.44 (ожидается отказ) и исправленный исходник (ожидается подтверждение обоих требований).
