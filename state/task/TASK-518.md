---
id: TASK-518
kind: task
title: "Финальный батч: коммит и push"
status: done
revision: 5
createdAt: 2026-11-28T21:07:03.828Z
updatedAt: 2026-11-28T21:11:15.657Z
boardId: task-mx0wi6et-t6muaa
chore: true
choreReason: "Владелец попросил завершить и запушить: накопились правка панели, персона тестировщика, политика, кейсы, драйвер и состояние."
nonScope: ["Не перезапускать сервер и не запускать apply.", "Не force-push и не ребейзить."]
owner:
  kind: agent
  label: DEVOPS
preset: devops
resultEvidence: ["Коммит c668ddd: 43 файла, +1096/−133; push e8317eb..c668ddd main -> main, local=remote=c668ddd.", "Пакеты: orchestrator 0.1.87 → 0.1.88 (a046a61b…), project-state-panel 0.1.53 → 0.1.54 (131d4d60…); прежние tgz удалены.", "make verify до коммита exit 0; после коммита exit 2 — document_stale docs/GUIDE.md (дата проверки 2026-11-28 старше файлов, датированных 2026-11-29).", "kit-update: write-profile-files cordis.patch.yml, install-plugins orchestrator 0.1.88 и panel 0.1.54 — развёртывание отстаёт."]
resultSummary: "Батч собран, закоммичен (c668ddd) и запушен: оркестратор 0.1.88 и панель 0.1.54 собраны, verify перед коммитом зелёный; после коммита verify красный из-за устаревшей даты проверки в docs/GUIDE.md."
role: DEVOPS
scope: [packages/, plugins/orchestrator/package.json]
---

Собери батч, закоммить и запушь. Состав: plugins/project-state-panel/client.js (исправление зависания вкладки плана), profile/cordis.patch.yml (персона TESTER про браузер из .tools; правки ролей из прошлых задач), plugins/orchestrator/orchestrator.mjs (правило о том, когда ставится флаг влияния на архитектуру), docs/cases (приёмочный кейс вкладки плана, драйвер, обновления), state/ (перегенерированные виды, строки задач), docs/analysis. Сделай: (1) подними версию оркестратора и пересобери пакет, удали прежний tgz; (2) прогони make verify; (3) закоммить; (4) запушь в текущую ветку и покажи, что remote обновился; (5) приложи план kit-update и скажи, какой версии развёртывание отстаёт. Верни: коммит, версии, вывод verify, вывод push, что осталось.
