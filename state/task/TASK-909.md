---
id: TASK-909
kind: task
title: "Установить Surge XT, Sforzando с пианино и ASIO4ALL 2.22"
status: open
revision: 2
createdAt: 2026-12-21T06:33:07.364Z
updatedAt: 2026-12-21T06:46:58.449Z
acceptance:
  - text: "Surge XT 1.4.0 standalone запускается и видит Launchkey MIDI"
    done: false
  - text: "Sforzando установлен и загружает SFZ-библиотеку акустического пианино"
    done: false
  - text: "ASIO4ALL 2.22 установлен и выбран в ASIO-настройках"
    done: false
  - text: "Настройки 48 кГц / малый буфер сохраняются после перезапуска"
    done: false
boardId: task-mxwwej2a-992rjc
chore: true
choreReason: "Установка прикладного ПО и аудиодрайвера по прямой просьбе владельца вне репозитория"
owner:
  kind: agent
  label: DEVOPS
role: DEVOPS
scope: ["%USERPROFILE%/Apps/Surge Synth Team", "%USERPROFILE%/Downloads/dsh-audio/", "Program Files/Plogue", "Program Files (x86)/ASIO4ALL v2"]
steps: ["Surge XT 1.4.0 portable", "ASIO4ALL 2.22", "Sforzando 1.9.7.1", "Библиотека Salamander Grand Piano", "Настроить ASIO и MIDI, проверить перезапуск"]
stepsDone: 0
---

На машине владельца установлены Surge XT 1.4.0 (синтезатор), Sforzando с библиотекой акустического пианино (и по возможности орган/электропиано), ASIO4ALL 2.22; владелец может выбирать звук и играть с Launchkey с минимальной задержкой.
