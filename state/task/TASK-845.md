---
id: TASK-845
kind: task
title: "Контрольный стенд двух кейсов: заморозить прежний store.mjs вместо живого профиля"
status: done
revision: 6
createdAt: 2026-12-06T16:12:06.993Z
updatedAt: 2026-12-06T16:19:32.678Z
boardId: task-mxc1hk0o-eu7721
nonScope: ["Продуктовый код plugins/ и scripts/", "Другие кейсы и драйверы", "docs/analysis/ и state/", "Перезапуск сервера, установка пакетов", "Закрытие задач"]
owner:
  kind: agent
  label: TESTER
preset: tester
reqIds: [REQ-347]
resultEvidence: ["Surface: red mxc1nxzz-q4zkv-1 (exit 1, DRIFT-1 проходит с evidence_drift, DRIFT-2 падает), green mxc1o692-d39sa-1 (exit 0, verified, DRIFT-1/DRIFT-2)", "Sibling: red mxc1pabn-b42qi-1 (exit 1, SIB-1 проходит с case_criterion_required, SIB-2 падает), green mxc1pd25-2yp03-1 (exit 0, verified, SIB-1/SIB-2)", "Драйверы больше не содержат C:\\Users\\1\\.dsh и INSTALLED; фикстуры docs/cases/fixtures/pre-fix-analysis/ и pre-fix-sibling/ с README", "node scripts/check-documentation.mjs --registry-only → exit 0", "case_gate: zakrytie ok:true; poverkhnost — IMPLEMENTER_UNKNOWN, потому что у кейса нет linkedTaskId"]
resultSummary: "Контрольный стенд двух кейсов переведён на замороженный wrong-product под docs/cases/fixtures и больше не читает живой профиль. Оба кейса перемерены: свежий red падает по ожидаемой причине (DRIFT-1/SIB-1 проходят, исправленная фаза в wrong-product отсутствует), green на текущем дереве exit 0, verified. Отклонение: вместо байтовой копии dab9b36 — текущий store с возвращёнными дефектами, потому что старый store отвергает фикстур invalid_record; это записано в README фикстур."
role: TESTER
scope: [docs/cases/]
---

Починить контрольный стенд двух кейсов приёмки, которые краснеют не из-за продукта: драйверы t-accept-surface-directory.mjs и t-accept-sibling-criteria.mjs проверяют отказ старой установленной сборки analysis, а после установки 15:13Z она совпала с исправленным исходником. Заморозить прежний store.mjs (git dab9b36) как wrong-product внутри драйвера и перемерить оба кейса через case_run: красный на замороженной старой версии по ожидаемой причине (evidence_drift / case_criterion_required), зелёный на текущем дереве.
