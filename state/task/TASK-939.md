---
id: TASK-939
kind: task
title: "Починить Filelight: зависание на мёртвых автомонтированиях /mnt/nas"
status: done
revision: 3
createdAt: 2026-12-07T15:30:59.650Z
updatedAt: 2026-12-07T15:32:12.337Z
acceptance:
  - text: "filelight открывает окно на рабочем столе менее чем за 2 с"
    done: false
  - text: "stat -f на /mnt/nas/ue и /mnt/nas/FPO_2 возвращается мгновенно"
    done: false
  - text: "в journal нет повторных попыток монтирования мёртвых шар"
    done: false
  - text: "рабочие NAS-шары (FPO, Hardware, exch_rpo_fpo) остаются смонтированными"
    done: false
boardId: task-mxdfgnf6-w6yiwv
chore: true
choreReason: "Хостовый инцидент вне репозитория: Filelight не открывался из-за двух мёртвых CIFS-автомонтирований в /etc/fstab."
inline: true
resultEvidence: ["DISPLAY=:1 /usr/bin/filelight → окно Filelight через 478 мс (замер xwininfo), скриншот /tmp/desk_fl.png", "stat -f /mnt/nas/ue и /mnt/nas/FPO_2: rc=0 за 8 мс (до правки: timeout >60 с)", "systemctl --failed → '0 loaded units listed'; journalctl -u mnt-nas-ue.mount -u mnt-nas-FPO_2.mount --since 18:27 → 'No entries'", "/etc/fstab: у //10.1.10.25/ue и //10.1.10.216/FPO_2 удалён x-systemd.automount; бэкап /etc/fstab.bak-2026-12-07", "df на /mnt/nas/ue и /mnt/nas/FPO_2 → 0m0.020s"]
resultSummary: "У двух мёртвых записей /etc/fstab (/mnt/nas/ue, /mnt/nas/FPO_2) убрано автомонтирование: их statfs больше не запускает зависающее CIFS-монтирование. Filelight открывается за 0,5 с и показывает диски; три рабочие NAS-шары остались смонтированы. Конфиг Filelight: skipList=/mnt/ + не сканировать чужие файловые системы."
---

Filelight открывается за секунды и показывает занятое место, а обращения к /mnt/nas/ue и /mnt/nas/FPO_2 больше не блокируются на десятки секунд.
