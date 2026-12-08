---
name: "godot-headless-pack-export-proof"
description: "Prove a Godot 4 project exports and runs from a PCK without export templates, and test whether raw-file loads (Image.load_from_file, FontFile.load_dynamic_font) still work inside the pack."
whenToUse: "Use when asked whether a Godot project can ship without export templates, whether an asset is in the PCK, or why a res:// path that works from source fails in an export build."
metadata:
  evolvedFrom: "task-mvpbrlpb-glva42, Unnamed Godot 4.7.2 /home/iustimov/.local/bin/godot"
  evolvedAt: "2026-10-26T14:05:18.450Z"
---

# Godot headless PCK export + pack-content proof

Godot 4.7.2 path in this workspace: `/home/iustimov/.local/bin/godot`.

## 1. Export a PCK without export templates

`--export-pack` writes data only, so it needs **no** platform templates (unlike `--export-release`). It does need a preset.

Write `<project>/export_presets.cfg`:

```ini
[preset.0]

name="Linux"
platform="Linux"
runnable=true
advanced_options=false
dedicated_server=false
custom_features=""
export_filter="all_resources"
include_filter=""
exclude_filter=""
export_path=""
patches=PackedStringArray()
encryption_include_filters=""
encryption_exclude_filters=""
seed=0
encrypt_pck=false
encrypt_directory=false
script_export_mode=2

[preset.0.options]
```

Then:

```bash
godot --headless --path <project> --export-pack "Linux" /tmp/out.pck
echo $?   # 0; print ends with "[ DONE ] savepack"
```

The empty `[preset.0.options]` prints `ERROR: Cannot get keys from nonexistent section "preset.0.options".` but the export still succeeds. Without `export_presets.cfg` it exits 1: `This project doesn't have an `export_presets.cfg` file at its root.`

**Run the export on an rsync copy, not the repo.** Export opens the editor and imports assets, which writes `*.import` files and `.godot/imported/*` into the project tree:

```bash
rsync -a --exclude '.git/' --exclude 'reports/' --exclude '.dsh/' <project>/ /tmp/exp/src/
```

## 2. Imported assets ship as .ctex, raw files are stripped

The log lists `res://.godot/imported/<file>.ctex` and `res://<file>.import`, never the raw `.png`/`.ttf`. `include_filter="*.png"` or the exact path does **not** add the raw file — the importer strips the source. So `Image.load_from_file("res://x.png")` and `FontFile.load_dynamic_font("res://x.ttf")` fail in a pack with `Error opening file` / `Error 7`, while `load("res://x.png")` works (remaps to the `.ctex`).

## 3. Inspect the pack from a scratch probe project

Create `/tmp/probe/project.godot` (minimal, only `config_version=5` + `[application] config/name=...`) and `/tmp/probe/probe.gd`:

```gdscript
extends SceneTree

func _initialize() -> void:
	print("mount=", ProjectSettings.load_resource_pack("/tmp/out.pck", true))
	print("raw exists=", FileAccess.file_exists("res://x.png"))
	var d := DirAccess.open("res://assets/ui/marks")
	print("dir=", d.get_files() if d else "NO DIR")
	var img := Image.load_from_file("res://x.png")
	print("image=", img)
	var tex = load("res://x.png")
	print("load=", tex, " size=", tex.get_size() if tex else "null")
	var gd: GDScript = load("res://app/ui/draft_mark.gd")
	print("product atlas=", gd.call("_atlas_texture"))
	quit()
```

```bash
godot --headless --path /tmp/probe --script res://probe.gd
```

`--script` accepts an absolute path to a `.gd` outside the project too, which gives a source-project positive control. Always run the same call against the source project to distinguish "broken everywhere" from "broken only in the pack".

## 4. Full export requirements

`--export-release "Linux" out.x86_64` without templates exits 1 and names the missing files:

`~/.local/share/godot/export_templates/<version>.stable/linux_debug.x86_64` and `linux_release.x86_64`.

Templates: `https://github.com/godotengine/godot/releases/download/<version>-stable/Godot_v<version>-stable_export_templates.tpz` (4.7.2: 1,281,349,702 B). Measure link speed with a ranged curl (`-r 0-16777215 -w '%{speed_download}'`) instead of downloading 1.2 GB. Google/GitHub CDN may reject large-offset ranges with `curl: (35) SSL_EOF`; do not read that as a missing file.
