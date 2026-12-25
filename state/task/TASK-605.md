---
id: TASK-605
kind: task
title: "Вернуть прокси-маршрут Codex: оболочка запускала dsh в обход обёртки"
status: done
revision: 3
createdAt: 2026-12-21T17:08:31.433Z
updatedAt: 2026-12-21T17:09:06.312Z
acceptance:
  - text: "Свежая интерактивная оболочка находит обёртку ~/.npm/dsh/bin/dsh раньше npm-шим ~/.npm/node/bin/dsh"
    done: false
  - text: "Проверка прокси-маршрута: curl через 127.0.0.1:18080 к chatgpt.com возвращает 200, API OpenAI и auth.openai.com отвечают через прокси"
    done: false
  - text: "Узел fetch с HTTP(S)_PROXY и NODE_USE_ENV_PROXY=1 получает 200 от chatgpt.com"
    done: false
boardId: task-mxxj3xsb-o0mwcv
chore: true
choreReason: "Локальная настройка окружения машины (PATH в ~/.bashrc), без изменения кода и профиля проекта."
inline: true
resultEvidence: ["curl -sS -m 10 -x http://127.0.0.1:18080 -w '%{http_code}' https://chatgpt.com -> 200 (VPN+прокси живы)", "curl через прокси к https://api.openai.com/v1/models -> 401, auth.openai.com -> 200", "bash -ic 'type -a dsh' первая строка: dsh is /home/iustimov/.npm/dsh/bin/dsh (до правки первым был /home/iustimov/.npm/node/bin/dsh)", "NODE_USE_ENV_PROXY=1 HTTPS_PROXY=http://127.0.0.1:18080 node -e fetch('https://chatgpt.com') -> proxied fetch: 200; без env -> UND_ERR_CONNECT_TIMEOUT", "tr '\\0' '\\n' </proc/143777/environ | grep -Ei proxy -> пусто (у текущего процесса прокси нет; нужен перезапуск dsh web через обёртку)", "Файл /home/iustimov/.bashrc: блок export PATH=\"$HOME/.npm/dsh/bin:$PATH\" перенесён после Qwen Code PATH block"]
resultSummary: "Причина не в VPN: туннель и прокси 127.0.0.1:18080 работают. Запущенный dsh web (pid 143777) стартовал 19:58:56 как node ~/.npm/node/bin/dsh web, без HTTP_PROXY/HTTPS_PROXY/NODE_USE_ENV_PROXY, поэтому Codex шёл напрямую на chatgpt.com (8.6.112.0:443) и получал таймаут. В ~/.bashrc блок Qwen Code добавлял ~/.npm/node/bin после блока обёртки, из-за чего dsh в интерактивной оболочке брал npm-шим. Блок обёртки перенесён после Qwen Code; свежая интерактивная оболочка теперь находит ~/.npm/dsh/bin/dsh первой."
---

Маршрут Codex к OpenAI/ChatGPT перестал отвечать: запросы шли напрямую на 8.6.112.0:443 и упирались в таймаут, хотя VPN и локальный прокси 127.0.0.1:18080 работают. Исправить порядок PATH в ~/.bashrc, чтобы команда dsh в интерактивной оболочке брала обёртку ~/.npm/dsh/bin/dsh, которая подключает egress.env и отправляет трафик OpenAI/ChatGPT через прокси.
