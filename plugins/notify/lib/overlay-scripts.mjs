/** How long an overlay window stays on screen, in milliseconds; 0 means persistent. */
export const DEFAULT_DISMISS_MS = 0

/**
 * The Linux/macOS overlay: a borderless, ALWAYS-ON-TOP window pinned to the top-right.
 *
 * `notify-send` cannot do either of the two things this was asked for: the desktop daemon
 * decides where a notification appears, and a notification is not a window, so a fullscreen
 * app, a focused window or Do-Not-Disturb can hide it. This is a real window with
 * `-topmost`, positioned from the screen's own width, so it is visible above whatever has
 * focus and always in the same corner. Tkinter is in the Python standard library and
 * present on this machine; the text arrives in the environment, so a question full of
 * quotes is data rather than script.
 */
/**
 * The fixed geometry every overlay uses, so several notifications cannot overlap.
 *
 * A notification is one process per popup, and processes cannot see each other, so the rule
 * that keeps them apart has to be agreed in advance rather than negotiated live: the same
 * width, the same height and the same vertical pitch, with the slot index choosing the row.
 * Fixed geometry is what makes "no overlap" a property of the design instead of a hope.
 */
export const OVERLAY_WIDTH = 360
export const OVERLAY_HEIGHT = 96
export const OVERLAY_PITCH = 104
export const OVERLAY_MARGIN = 24
/** How many popups may stack before the last row is reused. */
export const OVERLAY_MAX_SLOTS = 8
/** A claim older than this is treated as abandoned (its process died without releasing). */
export const SLOT_STALE_SECONDS = 45

/**
 * The lowest stack slot nobody holds, or null when every slot is taken.
 *
 * Pure, and the Python and PowerShell overlays implement the same rule: a claim is a file
 * created exclusively (`O_CREAT|O_EXCL` / `FileMode.CreateNew`), so two processes racing for
 * the same row cannot both win. Stale claims are pruned by the caller before this is asked.
 *
 * @param occupied - Slot indices currently claimed.
 * @returns The lowest free index below {@link OVERLAY_MAX_SLOTS}, or null.
 */
export function firstFreeSlot(occupied = []) {
  const taken = new Set(occupied)
  for (let slot = 0; slot < OVERLAY_MAX_SLOTS; slot += 1) {
    if (!taken.has(slot)) return slot
  }
  return null
}

/**
 * The Linux/macOS overlay: a borderless, ALWAYS-ON-TOP window pinned to the top-right.
 *
 * `notify-send` cannot do any of the three things this was asked for: the desktop daemon decides
 * where a notification appears, a notification is not a window (so a fullscreen app, a focused
 * window or Do-Not-Disturb can hide it), and it has no close button. This is a real window with
 * `-topmost`, positioned from the screen's own width, with:
 *
 *   - a ✕ that dismisses it immediately,
 *   - a title and body that OPEN the given URL and dismiss (the running GUI, same server),
 *   - a hover PAUSE when an auto-dismiss is configured, so a notification being read does not vanish,
 *   - a stack slot, claimed atomically, so simultaneous notifications line up instead of
 *     drawing on top of one another.
 *
 * Tkinter is in the Python standard library; every piece of text arrives in the environment, so
 * a question full of quotes is data rather than script.
 */
export const OVERLAY_PYTHON_SCRIPT = [
  'import os, glob, time, subprocess',
  'import tkinter as tk',
  "title = os.environ.get('DSH_NOTIFY_TITLE', '')",
  "body = os.environ.get('DSH_NOTIFY_BODY', '')",
  "url = os.environ.get('DSH_NOTIFY_URL', '')",
  "dismiss = int(os.environ.get('DSH_NOTIFY_MS', '0') or 0)",
  "slots_dir = os.environ.get('DSH_NOTIFY_SLOTS', '')",
  'WIDTH = 360',
  'HEIGHT = 96',
  'PITCH = 104',
  'MARGIN = 24',
  'MAX_SLOTS = 8',
  'STALE = 45',
  'claim = None',
  'slot = 0',
  'if slots_dir:',
  '    try:',
  '        os.makedirs(slots_dir, exist_ok=True)',
  '        now = time.time()',
  '        for old in glob.glob(os.path.join(slots_dir, "slot-*")):',
  '            try:',
  '                if now - os.path.getmtime(old) > STALE:',
  '                    os.remove(old)',
  '            except OSError:',
  '                pass',
  '        for candidate in range(MAX_SLOTS):',
  '            path = os.path.join(slots_dir, "slot-%d" % candidate)',
  '            try:',
  '                handle = os.open(path, os.O_CREAT | os.O_EXCL | os.O_WRONLY)',
  '                os.close(handle)',
  '                claim = path',
  '                slot = candidate',
  '                break',
  '            except OSError:',
  '                continue',
  '    except OSError:',
  '        claim = None',
  'bg = "#12161f"',
  'fg = "#eaeef7"',
  'dim = "#8f9bb3"',
  'accent = "#5aa9ff"',
  'root = tk.Tk()',
  'root.overrideredirect(True)',
  "root.attributes('-topmost', True)",
  'try:',
  "    root.attributes('-alpha', 0.98)",
  'except Exception:',
  '    pass',
  'def release():',
  '    if claim:',
  '        try:',
  '            os.remove(claim)',
  '        except OSError:',
  '            pass',
  'shell = tk.Frame(root, bg=fg, highlightthickness=0)',
  'shell.pack(fill="both", expand=True)',
  'stripe = tk.Frame(shell, bg=accent, width=4)',
  'stripe.pack(side="left", fill="y")',
  'inner = tk.Frame(shell, bg=bg, padx=12, pady=9)',
  'inner.pack(side="left", fill="both", expand=True)',
  // A little breathing room above the title: a fixed-height window with top-packed content
  // otherwise reads as a box with a dead strip under it.
  'tk.Frame(inner, bg=bg, height=5).pack(fill="x")',
  'top = tk.Frame(inner, bg=bg)',
  'top.pack(fill="x")',
  "close = tk.Label(top, text='\u00d7', fg=dim, bg=bg, font=('DejaVu Sans', 14, 'bold'), cursor='hand2', width=2)",
  "close.pack(side='right')",
  "title_label = tk.Label(top, text=title, fg=accent, bg=bg, font=('DejaVu Sans', 10, 'bold'), anchor='w')",
  "title_label.pack(side='left')",
  "body_label = tk.Label(inner, text=body, fg=fg, bg=bg, font=('DejaVu Sans', 9), anchor='w', justify='left', wraplength=WIDTH - 48)",
  'body_label.pack(fill="x")',
  'root.update_idletasks()',
  'screen = root.winfo_screenwidth()',
  // POSITION IS THE WORK AREA, NOT THE SCREEN. The card sat at MARGIN=24 from the raw top edge,
  // and on a HiDPI GNOME desktop the shell's 70 px top bar is a window ABOVE the overlay: the
  // close row was under it, every click went to the bar, and the notification could not be
  // dismissed (measured 2026-12-01: the same Tk window ignored a click at +2496+24 and dismissed
  // at +2496+88; _NET_WORKAREA is 132,70,2748,1850). The property holds one 4-tuple per desktop,
  // so read the one for _NET_CURRENT_DESKTOP; when xprop or the property is missing, fall back to
  // the whole screen, which is what the old code always used.
  'def work_area(width, height):',
  '    try:',
  '        raw = subprocess.check_output(["xprop", "-root", "_NET_WORKAREA"], text=True, timeout=2)',
  '        values = [int(part) for part in raw.split("=", 1)[1].replace(",", " ").split()]',
  '        current = 0',
  '        try:',
  '            desk = subprocess.check_output(["xprop", "-root", "_NET_CURRENT_DESKTOP"], text=True, timeout=2)',
  '            current = max(0, int(desk.split("=", 1)[1].strip()))',
  '        except Exception:',
  '            current = 0',
  '        base = current * 4',
  '        if len(values) >= base + 4:',
  '            wx, wy, ww, wh = values[base:base + 4]',
  '            if ww > 0 and wh > 0:',
  '                return wx, wy, ww, wh',
  '    except Exception:',
  '        pass',
  '    return 0, 0, width, height',
  'wx, wy, ww, wh = work_area(screen, root.winfo_screenheight())',
  // One line per finished session means the height must follow the text: a fixed 96px card
  // clipped the third session and silently dropped the rest of the message.
  'height = max(HEIGHT, 46 + body_label.winfo_reqheight())',
  "root.geometry('%dx%d+%d+%d' % (WIDTH, height, wx + ww - WIDTH - MARGIN, wy + MARGIN + slot * PITCH))",
  'def close_now(*_ignored):',
  '    release()',
  '    root.destroy()',
  'def open_now(*_ignored):',
  '    release()',
  '    if url:',
  '        try:',
  '            import webbrowser',
  '            if not webbrowser.open(url):',
  '                raise RuntimeError("no browser")',
  '        except Exception:',
  '            try:',
  '                import subprocess',
  '                subprocess.Popen(["xdg-open", url])',
  '            except Exception:',
  '                pass',
  '    root.destroy()',
  'timer = {}',
  'def arm():',
  '    if dismiss > 0:',
  '        timer["id"] = root.after(dismiss, close_now)',
  'def pause(*_ignored):',
  '    if "id" in timer:',
  '        root.after_cancel(timer["id"])',
  '        del timer["id"]',
  'def resume(*_ignored):',
  '    pause()',
  '    arm()',
  "close.bind('<Button-1>', close_now)",
  "top.bind('<Button-1>', open_now)",
  "body_label.bind('<Button-1>', open_now)",
  "inner.bind('<Button-1>', open_now)",
  'for widget in (inner, top, body_label, title_label):',
  "    widget.bind('<Enter>', pause)",
  "    widget.bind('<Leave>', resume)",
  "def close_hot(*_ignored):",
  "    close.config(fg=fg)",
  "def close_cold(*_ignored):",
  "    close.config(fg=dim)",
  "close.bind('<Enter>', close_hot)",
  "close.bind('<Leave>', close_cold)",
  "title_label.bind('<Button-1>', open_now)",
  'try:',
  "    root.bind('<Escape>', close_now)",
  'except Exception:',
  '    pass',
  'arm()',
  'root.mainloop()',
].join('\n')

/**
 * The Windows overlay: a borderless TopMost WinForms window in the primary screen's
 * top-right corner. A toast is placed by the OS (bottom-right by default) and Focus Assist
 * can suppress it, which is the opposite of "visible anywhere"; a TopMost window is not.
 * The text arrives in `$env:`, so no quoting question arises.
 */
/**
 * The Windows overlay: the same window as the Linux one, in WinForms.
 *
 * A borderless `TopMost` form in the primary screen's top-right, anchored to
 * `WorkingArea.Right`, with the same ✕, the same click-to-open, the same hover pause and the
 * same fixed geometry so stacked notifications line up. `ShowInTaskbar = $false` keeps it out
 * of the taskbar list, `AutoScaleMode = Dpi` keeps a 360x96 window 360x96 on a scaled display,
 * and everything the human reads arrives in `$env:`, so no quoting question arises.
 */
export const WINDOWS_OVERLAY_SCRIPT = [
  "$ErrorActionPreference = 'Stop'",
  'Add-Type -AssemblyName System.Windows.Forms',
  'Add-Type -AssemblyName System.Drawing',
  '$width = 360',
  // One line per finished session: the form grows instead of clipping the third one.
  '$lines = 1',
  'if ($env:DSH_NOTIFY_LINES) { $lines = [int]$env:DSH_NOTIFY_LINES }',
  '$bodyHeight = [Math]::Max(54, 17 * $lines)',
  '$height = 34 + $bodyHeight + 12',
  '$pitch = 104',
  '$margin = 24',
  '$maxSlots = 8',
  '$stale = 45',
  '$slot = 0',
  '$claim = $null',
  'if ($env:DSH_NOTIFY_SLOTS) {',
  '  New-Item -ItemType Directory -Force -Path $env:DSH_NOTIFY_SLOTS | Out-Null',
  '  Get-ChildItem -Path $env:DSH_NOTIFY_SLOTS -Filter "slot-*" -ErrorAction SilentlyContinue | Where-Object { ((Get-Date) - $_.LastWriteTime).TotalSeconds -gt $stale } | Remove-Item -Force -ErrorAction SilentlyContinue',
  '  foreach ($candidate in 0..($maxSlots - 1)) {',
  '    $path = Join-Path $env:DSH_NOTIFY_SLOTS ("slot-" + $candidate)',
  '    try {',
  '      $stream = [System.IO.File]::Open($path, [System.IO.FileMode]::CreateNew, [System.IO.FileAccess]::Write)',
  '      $stream.Close()',
  '      $claim = $path',
  '      $slot = $candidate',
  '      break',
  '    } catch { }',
  '  }',
  '}',
  '$form = New-Object System.Windows.Forms.Form',
  "$form.FormBorderStyle = 'None'",
  "$form.StartPosition = 'Manual'",
  "$form.AutoScaleMode = 'Dpi'",
  '$form.TopMost = $true',
  '$form.ShowInTaskbar = $false',
  '$form.BackColor = [System.Drawing.Color]::FromArgb(18, 22, 31)',
  '$form.Size = New-Object System.Drawing.Size($width, $height)',
  '$area = [System.Windows.Forms.Screen]::PrimaryScreen.WorkingArea',
  '$form.Location = New-Object System.Drawing.Point(($area.Right - $width - $margin), ($area.Top + $margin + ($slot * $pitch)))',
  '$stripe = New-Object System.Windows.Forms.Panel',
  '$stripe.BackColor = [System.Drawing.Color]::FromArgb(90, 169, 255)',
  '$stripe.Location = New-Object System.Drawing.Point(0, 0)',
  '$stripe.Size = New-Object System.Drawing.Size(4, $height)',
  '$title = New-Object System.Windows.Forms.Label',
  '$title.Text = $env:DSH_NOTIFY_TITLE',
  '$title.ForeColor = [System.Drawing.Color]::FromArgb(90, 169, 255)',
  '$title.Font = New-Object System.Drawing.Font("Segoe UI", 10, [System.Drawing.FontStyle]::Bold)',
  '$title.Location = New-Object System.Drawing.Point(14, 10)',
  '$title.Size = New-Object System.Drawing.Size(264, 20)',
  '$close = New-Object System.Windows.Forms.Label',
  '$close.Text = [char]0x00d7',
  '$close.ForeColor = [System.Drawing.Color]::FromArgb(143, 155, 179)',
  '$close.Font = New-Object System.Drawing.Font("Segoe UI", 11)',
  '$close.TextAlign = [System.Drawing.ContentAlignment]::MiddleCenter',
  '$close.Cursor = [System.Windows.Forms.Cursors]::Hand',
  '$close.Location = New-Object System.Drawing.Point(320, 6)',
  '$close.Size = New-Object System.Drawing.Size(30, 26)',
  // Opening the GUI lives on its OWN control. Bound to the title and body, a stray
  // click on this always-on-top card - which sits in the top-right corner, over a
  // Windows browser's tab strip - opened the harness in a browser "out of nowhere".
  // Measured twice on this machine before the change; the card now dismisses instead.
  '$open = New-Object System.Windows.Forms.Label',
  '$open.Text = [char]0x2197',
  '$open.ForeColor = [System.Drawing.Color]::FromArgb(143, 155, 179)',
  '$open.Font = New-Object System.Drawing.Font("Segoe UI", 10)',
  '$open.TextAlign = [System.Drawing.ContentAlignment]::MiddleCenter',
  '$open.Cursor = [System.Windows.Forms.Cursors]::Hand',
  '$open.Location = New-Object System.Drawing.Point(286, 6)',
  '$open.Size = New-Object System.Drawing.Size(26, 26)',
  '$body = New-Object System.Windows.Forms.Label',
  '$body.Text = $env:DSH_NOTIFY_BODY',
  '$body.ForeColor = [System.Drawing.Color]::FromArgb(234, 238, 247)',
  '$body.Font = New-Object System.Drawing.Font("Segoe UI", 9)',
  '$body.Location = New-Object System.Drawing.Point(14, 34)',
  '$body.Size = New-Object System.Drawing.Size(332, $bodyHeight)',
  '$form.Controls.AddRange(@($stripe, $title, $body, $open, $close))',
  '$dismissMs = [int]$env:DSH_NOTIFY_MS',
  '$persistent = $dismissMs -le 0',
  '$timer = New-Object System.Windows.Forms.Timer',
  'if (-not $persistent) {',
  '  $timer.Interval = $dismissMs',
  '  $timer.Add_Tick({ if ($claim) { Remove-Item -Force -ErrorAction SilentlyContinue $claim }; $form.Close() })',
  '}',
  '$openHandler = {',
  '  if ($claim) { Remove-Item -Force -ErrorAction SilentlyContinue $claim }',
  '  if ($env:DSH_NOTIFY_URL) { Start-Process $env:DSH_NOTIFY_URL -ErrorAction SilentlyContinue }',
  '  $form.Close()',
  '}',
  '$closeHandler = { if ($claim) { Remove-Item -Force -ErrorAction SilentlyContinue $claim }; $form.Close() }',
  '$pauseHandler = { if (-not $persistent) { $timer.Stop() } }',
  '$resumeHandler = { if (-not $persistent) { $timer.Start() } }',
  '$close.Add_Click($closeHandler)',
  '$open.Add_Click($openHandler)',
  '$title.Add_Click($closeHandler)',
  '$body.Add_Click($closeHandler)',
  '$close.Add_MouseEnter({ $close.ForeColor = [System.Drawing.Color]::FromArgb(234, 238, 247) })',
  '$close.Add_MouseLeave({ $close.ForeColor = [System.Drawing.Color]::FromArgb(143, 155, 179) })',
  '$open.Add_MouseEnter({ $open.ForeColor = [System.Drawing.Color]::FromArgb(234, 238, 247) })',
  '$open.Add_MouseLeave({ $open.ForeColor = [System.Drawing.Color]::FromArgb(143, 155, 179) })',
  'foreach ($control in @($form, $title, $body, $open)) { $control.Add_MouseEnter($pauseHandler); $control.Add_MouseLeave($resumeHandler) }',
  '$form.Add_FormClosed({ if ($claim) { Remove-Item -Force -ErrorAction SilentlyContinue $claim } })',
  'if (-not $persistent) { $timer.Start() }',
  '[void]$form.ShowDialog()',
].join('\n')

/** The AppId a Windows toast is published under, so the OS has something to attribute it to. */
export const WINDOWS_APP_ID = '{1AC14E77-02E7-4E5D-B744-2EB1AE5198B7}\\WindowsPowerShell\\v1.0\\powershell.exe'

/**
 * The PowerShell the Windows path runs.
 *
 * The notification text is NOT interpolated into this script: it arrives in
 * `DSH_NOTIFY_TITLE` / `DSH_NOTIFY_BODY` and is XML-escaped by .NET inside the script. A title
 * containing a quote or a `<` is therefore a title, not a syntax error and not an injection.
 * WinRT toasts are tried first; a machine whose PowerShell cannot load them falls back to a
 * tray balloon so the notification still arrives.
 */
export const WINDOWS_SCRIPT = [
  "$ErrorActionPreference = 'Stop'",
  '$title = [System.Security.SecurityElement]::Escape($env:DSH_NOTIFY_TITLE)',
  '$body = [System.Security.SecurityElement]::Escape($env:DSH_NOTIFY_BODY)',
  'try {',
  '  [Windows.UI.Notifications.ToastNotificationManager, Windows.UI.Notifications, ContentType = WindowsRuntime] | Out-Null',
  '  $xml = New-Object Windows.Data.Xml.Dom.XmlDocument',
  '  $xml.LoadXml("<toast><visual><binding template=\\"ToastGeneric\\"><text>$title</text><text>$body</text></binding></visual></toast>")',
  '  $toast = [Windows.UI.Notifications.ToastNotification]::new($xml)',
  '  [Windows.UI.Notifications.ToastNotificationManager]::CreateToastNotifier($env:DSH_NOTIFY_APPID).Show($toast)',
  '} catch {',
  '  Add-Type -AssemblyName System.Windows.Forms',
  '  $icon = New-Object System.Windows.Forms.NotifyIcon',
  '  $icon.Icon = [System.Drawing.SystemIcons]::Information',
  '  $icon.Visible = $true',
  '  $icon.ShowBalloonTip(5000, $env:DSH_NOTIFY_TITLE, $env:DSH_NOTIFY_BODY, [System.Windows.Forms.ToolTipIcon]::Info)',
  '  Start-Sleep -Seconds 6',
  '  $icon.Dispose()',
  '}',
].join('\n')
