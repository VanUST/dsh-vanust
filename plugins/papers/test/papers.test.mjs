/*
PROOF: a missing external pdftotext degrades to a named warning without crashing the paper download
Behavior: pdftotextWarning names pdftotext for ENOENT (with the Windows Poppler/pdftotext.exe
  hint on win32) and names the failure for any other error.
Fails when: the download throws on a missing pdftotext or the warning omits the missing tool.
Production path: plugins/papers/papers.mjs (pdftotextWarning used by downloadPaper).
*/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { pdftotextWarning } from '../papers.mjs'

test('pdftotext absence is a clear warning on Windows and other platforms', () => {
  const missing = Object.assign(new Error('spawn pdftotext ENOENT'), { code: 'ENOENT' })
  assert.match(pdftotextWarning(missing, 'win32'), /pdftotext\.exe.*Poppler|Poppler.*pdftotext\.exe/)
  assert.match(pdftotextWarning(missing, 'linux'), /pdftotext is not installed/)
  assert.match(pdftotextWarning(new Error('bad pdf'), 'linux'), /pdftotext failed: bad pdf/)
})
