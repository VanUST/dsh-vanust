---
name: "push-dsh-kit-when-gnutls-handshake-fails"
description: "When `git push` to this remote fails with gnutls_handshake: retry with HTTP/1.1/1.0 variants, never read the exit code through a pipe, and verify the remote HEAD with ls-remote."
metadata:
  evolvedFrom: "dsh-kit state-ecosystem session, 2026-11-17: push retries at commits 6ac5635, ab91e3a, 06b7193, dda4e58; the push variant that worked differed each time."
  evolvedAt: "2026-11-17T16:55:38.432Z"
---

# Push dsh-kit to origin when gnutls_handshake fails

`git push origin main` to `https://github.com/VanUST/dsh-vanust/` fails about half the
time with `gnutls_handshake() failed: Error in the push function` (or "...TLS connection
was non-properly terminated"). The commit is fine; only the push transport is flaky.
`ls-remote` fails the same way, so you cannot verify the remote on the first try either.

## Procedure

1. **Never read the exit code through a pipe.** `git push | tail -3` reports tail's
   status (0), so a failed push looks successful. Redirect to a file instead:
   ```
   git -c http.version=HTTP/1.1 push origin main >/tmp/push.log 2>&1; echo "exit=$?"; tail -2 /tmp/push.log
   ```
2. **Retry with transport variants**, stopping at the first exit 0:
   ```
   for v in 1 2 3 4 5; do
     case $v in
       1) git -c http.version=HTTP/1.1 push origin main >/tmp/p$v.log 2>&1 ;;
       2) git -c http.version=HTTP/1.0 push origin main >/tmp/p$v.log 2>&1 ;;
       3) git push origin main >/tmp/p$v.log 2>&1 ;;
       4) git -c http.version=HTTP/1.1 -c http.postBuffer=1048576000 push origin main >/tmp/p$v.log 2>&1 ;;
       5) git -c http.version=HTTP/1.0 push origin main >/tmp/p$v.log 2>&1 ;;
     esac
     rc=$?; echo "v$v exit=$rc"; [ $rc -eq 0 ] && { echo PUSHED v$v; break; }; sleep 6
   done
   ```
   `HTTP/1.1` helps on some days, `HTTP/1.0` on others; a large commit (hundreds of
   files) fails more often than a small one, so retrying a few times matters.
3. **Verify the remote HEAD, retrying too**, and compare with `git rev-parse HEAD`:
   ```
   for i in 1 2 3 4; do git -c http.version=HTTP/1.0 ls-remote origin main >/tmp/ls.log 2>&1 && { cat /tmp/ls.log; break; }; sleep 4; done
   echo "local=$(git rev-parse HEAD)"
   ```
   A push that returned 0 is not proof until `refs/heads/main` equals the local HEAD.
   `http.version=HTTP/1.0` prints a harmless "unknown value" warning — the fetch still
   works.
4. If all variants fail for several minutes, the network is down, not the repo: report
   the exact error and the local HEAD instead of claiming a push.

## Why this exists

Session evidence: `gnutls_handshake` failures on `git push` at 6ac5635, ab91e3a,
06b7193 and dda4e58; each landed on a different variant (HTTP/1.1 or HTTP/1.0). One
loop silently reported `pushed=1` because the status came from `tail` after a pipe.
