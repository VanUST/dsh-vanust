---
id: TASK-607
kind: task
title: "DEVOPS — обновить client.js панели состояния на :3080 без перезапуска"
status: done
revision: 6
createdAt: 2026-12-21T17:31:20.203Z
updatedAt: 2026-12-22T10:18:08.313Z
acceptance:
  - text: "Установленный client.js панели состояния совпадает по sha256 с plugins/project-state-panel/client.js, :3080 не перезапускался, названы команды/вывод/коды и что не проверено."
    done: false
boardId: task-mxxjwyzx-ijzl01
chore: true
choreReason: "Доставка исправленного клиента панели H07 в работающий :3080 для живой приёмки без перезапуска, по требованию автономного продолжения плана."
nonScope: ["Не останавливать и не перезапускать :3080; не трогать cordis.patch.yml, package.json и другие плагины", "Не менять state/, docs/, исходники; не выводить секреты"]
owner:
  kind: agent
  label: DEVOPS
preset: devops
resultEvidence: ["sha256sum installed/client.js и plugins/project-state-panel/client.js: оба 0c3b561e17b08ec369cc91194736274a2d835b13847acdcd262031d92c44af9f", "curl /plugins/??@cc/dsh-project-state-panel/client.js&rev=ebc23f143a1a -> HTTP 200 size=532614; старый rev=57ed7f009ec6 -> 404", "ss/ps: PID 7025, старт Mon Dec 21 20:18:25 2026, не менялся; curl http://127.0.0.1:3080/ -> HTTP 401", "node scripts/kit-update.mjs --check --json: exit 0, drift=null, server.running=true"]
resultSummary: "Пересобранный client.js панели состояния доставлен в работающий :3080 без перезапуска: установленный ~/.npm/dsh/profiles/web/node_modules/@cc/dsh-project-state-panel/client.js заменён атомарно и совпадает с plugins/project-state-panel/client.js по sha256 0c3b561e…; создан бэкап client.js.bak-0.1.154. :3080 (PID 7025, старт 20:18:25) отдаёт новый бандл (rev ebc23f143a1a, HTTP 200), старый rev — 404; kit-update --check drift=null, HTTP 401. Профиль, package.json, другие плагины, state и docs не менялись."
role: DEVOPS
---

Доставить пересобранный client.js панели состояния в работающий :3080 без остановки и перезапуска сервера: 1) проверить, откуда :3080 отдаёт client.js (@cc/dsh-project-state-panel в профиле), сверить sha256 текущего установленного client.js и нового plugins/project-state-panel/client.js; 2) безопасно заменить установленный client.js копией plugins/project-state-panel/client.js (сохранить бэкап рядом, например client.js.bak-0.1.154), не трогая cordis.patch.yml, package.json, другие плагины и не перезапуская :3080; 3) проверить sha256 установленного файла и что HTTP-запрос/страница получает новый бандл (через существующий URL/статику, без токенов в выводе); 4) ничего не менять в state/docs/плагинах-исходниках, не выводить секреты. Верни команды, вывод, коды и sha256 до/после. Если замена файла на работающем сервере небезопасна или не подхватывается — остановись и назови причину.
