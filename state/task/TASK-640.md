---
id: TASK-640
kind: task
title: "AmneziaVPN: снять 4.8.15.4 и поставить 5.1.1.10"
status: done
revision: 3
createdAt: 2026-12-02T12:30:07.469Z
updatedAt: 2026-12-02T12:30:15.821Z
acceptance:
  - text: "components.xml показывает 5.1.1.10"
    done: false
  - text: "служба AmneziaVPN активна и включена"
    done: false
  - text: "пользовательский конфиг с серверами сохранён"
    done: false
boardId: task-mx63st2d-chhxyh
chore: true
choreReason: "Замена клиента на машине владельца по прямой просьбе; кода проекта это не меняет."
inline: true
resultEvidence: ["grep '<Version>' /opt/AmneziaVPN/components.xml → 5.1.1.10, InstallDate 2026-12-02", "systemctl status AmneziaVPN → active (running), enabled; сокет /var/run/amneziavpn/daemon.socket создан", "ls /opt/AmneziaVPN/client → нет (старая раскладка 4.8 удалена); /opt/AmneziaVPN/bin/amneziawg-go на месте", "ldd /opt/AmneziaVPN/bin/AmneziaVPN → all libs resolved", "конфиг сохранён: ~/.config/AmneziaVPN.ORG/AmneziaVPN.conf (30610 B, mtime 14:09), резервная копия ~/amnezia-config-backup-20261202-152647"]
resultSummary: "Старый AmneziaVPN 4.8.15.4 снят (служба остановлена и отключена, /opt/AmneziaVPN и симлинки удалены), установлен AmneziaVPN 5.1.1.10 из скачанного .run в headless-режиме Qt IFW (pkexec). Служба активна и включена, конфиг с профилями серверов сохранён и забэкаплен."
scope: [/opt/AmneziaVPN, /etc/systemd/system/AmneziaVPN.service, /usr/local/bin/AmneziaVPN, /usr/share/applications/AmneziaVPN.desktop, /home/omega-luler/Downloads/AmneziaVPN_5.1.1.10_linux_x64.run]
---

На машине владельца заменить установленный клиент AmneziaVPN 4.8.15.4 на скачанный AmneziaVPN 5.1.1.10, сохранив профили серверов и службу.
