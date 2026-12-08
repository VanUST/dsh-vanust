---
name: "pin-gated-hf-model-without-downloading"
description: "Pin a gated Hugging Face checkpoint's file sizes, sha256 and code commit without downloading weights or leaking tokens."
whenToUse: "When planning or verifying a gated HF model (weights) and downloads are out of scope, blocked by credentials, or must be checksum-verified later."
metadata:
  evolvedFrom: "task-mw93l1gu-y5e3di (WP2 VGGT-Omega research, 2026-11-09): gated facebook/VGGT-Omega, weights not downloaded, sha256 taken from HF API blobs."
  evolvedAt: "2026-11-09T10:14:06.163Z"
---

# Pin a gated Hugging Face model without downloading it

Use when you must plan/verify a gated HF checkpoint (weights) but downloading is out of scope or credentials are absent.

## Steps

1. Read public metadata, including LFS size and sha256:
   ```bash
   curl -s "https://huggingface.co/api/models/<org>/<repo>" | jq '{gated, private, license: .cardData.license, lastModified}'
   curl -s "https://huggingface.co/api/models/<org>/<repo>?blobs=true" | jq '.siblings[] | {name: .rfilename, size, sha256: .lfs.sha256}'
   ```
   `gated: "manual"` means approval-based access. The `lfs.sha256` is the checksum to verify after download; the API exposes it even when the blobs are gated.

2. Do NOT treat `/raw/main/LICENSE.txt` as the license for a gated repo — it returns HTTP 401 with "Access to model ... is restricted". Read the code repository's `LICENSE` at the pinned commit instead, and note the HF `license` tag separately.

3. Check auth state without printing secrets:
   ```bash
   [ -n "${HF_TOKEN:-}" ] && echo "HF_TOKEN set" || echo "HF_TOKEN unset"
   hf auth whoami 2>&1 | sed -E 's/(hf_|token)[A-Za-z0-9_]+/REDACTED/g'
   ls -1 ~/.cache/huggingface/hub 2>/dev/null | grep -i '<repo-name>' || echo "no cached weights"
   ```
   Report "not logged in" as a provisioning gap, not as a failed download. Never echo the token.

4. Pin the code commit and snapshot docs immutably:
   ```bash
   curl -s https://api.github.com/repos/<org>/<repo>/commits/main | jq -r '.sha'
   ```
   Fetch `https://raw.githubusercontent.com/<org>/<repo>/<sha>/README.md` (commit SHA, not `main`) and store it under the research dir; `sha256sum` the snapshots.

5. Put the exact post-download check in the plan:
   ```bash
   sha256sum <file>   # must equal the lfs.sha256 from step 1
   ```
   Then `model.load_state_dict(torch.load(ckpt, map_location="cpu"), strict=True)` and assert output shapes.

## Failure this prevents

- Writing an "install/verify" plan whose checksum cannot be checked because the repo is gated.
- Leaking a token into logs while probing access.
- Citing moving `main` docs as evidence; a later reader cannot reproduce the facts.
- Confusing a 401 license page with "no license".
