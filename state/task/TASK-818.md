---
id: TASK-818
kind: task
title: "Независимая приёмка: основание, независимость, бриф, ожидание, план и документы"
status: done
revision: 6
createdAt: 2026-12-06T10:42:42.713Z
updatedAt: 2026-12-06T16:12:48.182Z
acceptance:
  - text: "Для каждого принятого поведения есть кейс с драйвером, реальной командой и измеренным красным на предыдущей версии (dab9b36) и зелёным на текущем дереве; красный падает по ожидаемой причине, а не из-за сломанной подготовки"
    done: false
  - text: "Критерии R1-AC-1…R5-AC-3 покрыты принятыми кейсами или явно названы непокрытыми с причиной"
    done: false
  - text: "Кейсы самопроверки и независимого прогона опираются на текст требования и критерии, а не на реализацию; в кейсе видно, какой именно runId подтверждает требование"
    done: false
  - text: "Кейс task_wait проверяет форму значения инструмента (кругооборот JSON без потерь, результат и тайм-аут), а не только внутреннюю функцию"
    done: false
  - text: "Реестр документов: кейс подтверждает зелёную проверку и то, что пропавшая зависимость по-прежнему красная; покрытие матрицы проверено на общем кейсе и неоднозначном AC, поздний отказ отличён от контрольного"
    done: false
  - text: "Прежнее падение plugins/orchestrator/test/*.test.mjs (`a real Analysis Record …` из-за удалённой записи architect-gate-and-plan-view.json) подтверждено как существовавшее до работы и названо, а не приписано исполнителю"
    done: false
  - text: "В отчёте: id кейсов, id прогонов, красный/зелёный с кодами, что не удалось измерить, и найденные дефекты без исправления продуктового кода"
    done: false
boardId: task-mxbppeow-3r1kof
nonScope: ["Продуктовый код плагинов и scripts/ — только чтение и запуск", "docs/ARCHITECTURE.md, docs/INDEX.md, docs/GUIDE.md, PLAN.md — не менять", "state/ и docs/analysis/ — только чтение", "Развёртывание, перезапуск сервера, установка пакетов"]
owner:
  kind: agent
  label: TESTER
preset: tester
reqIds: [REQ-346, REQ-347, REQ-348, REQ-349, REQ-350]
resultEvidence: ["Кейсы приёмки: osnovanie-trebovaniya-tri-vida-predlozhenie-bez-odobreniya-i (run mxc1f4g7-u7n8t-1, exit 0), nezavisimyy-progon-podtverzhdaet-trebovanie-samoproverka-i-p (mxc1f7pn-rsdgh-1, exit 0), matritsa-pokrytiya-rovno-nazvannye-kriterii-obshchiy-ac-n-i (mxc1fb0y-bgo1u-1, exit 0), r-5-odnim-progonom-matritsa-rovno-po-kriteriyam-pozdniy-otka (mxc1fdvg-lm0p9-1, exit 0)", "delegirovanie-ozhidanie-odnim-vyzovom-kompaktnaya-zametka-i (mxbxlftz-tbjow-1, exit 0), r-3-odnim-progonom-brif-tselikom-lokalnaya-pravka-bez-konsul (mxbxlrv7-39f4h-1, exit 0), reestr-dokumentov-zelenyy-i-po-prezhnemu-lovit-propavshuyu-z (mxbxln2a-n00m1-1, exit 0), pervaya-otrisovka-paneli-ne-rastet-s-istoriey-rezhimy-i-sche (mxbqseie-4tmrn-1, exit 0)", "Три измеренных дефекта возвращены исполнителю и исправлены; повторные прогоны 16:10Z зелёные", "Два контрольных стенда (poverkhnost-katalog…, zakrytie-zadachi-s-dvumya…) краснеют из-за стенда, не продукта; исправление — task-mxc1hk0o-eu7721"]
resultSummary: "Независимая приёмка проведена: пять кейсов с драйверами, три дефекта возвращены исполнителю и исправлены, четыре кейса перемерены 16:10Z на текущем дереве, делегирование, реестр документов и панель зелёные. Два контрольных стенда краснеют из-за живого профиля как wrong-product; вынесены в task-mxc1hk0o-eu7721."
role: TESTER
scope: [docs/cases/, tests/]
---

Независимо принять пять требований программы: написать и прогнать кейсы приёмки на публичных поверхностях, измерить красный на предыдущей версии и зелёный на текущем дереве, покрыть критерии R1-AC-1…R5-AC-3 и назвать непокрытое. Проверяемые поведения: (1) самопроверка не подтверждает требование, независимый прогон подтверждает и оставляет в трассировке свой runId; прямой переход в proven без proofRuns отклоняется; (2) три вида основания различимы, предложение без одобрения не подтверждается, старая запись читается; (3) task_wait отдаёт пригодный результат без ошибки формата, заметка не выгружает строку, длинный бриф не теряет inputs и критерии, блок ревьюера называет базовую версию; (4) реестр документов зелёный и по-прежнему ловит пропавшую зависимость; матрица покрывает ровно названные критерии, общий AC-n не связывает чужие требования, поздний отказ отличим от контрольного и от сбоя до запуска.
