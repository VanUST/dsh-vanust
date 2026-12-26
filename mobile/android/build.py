"""Python 3.9+, JAVA_HOME (17) and ANDROID_HOME (SDK 35 or 36)."""
from hashlib import sha256
from pathlib import Path
import os
import secrets
import subprocess
import tempfile
import urllib.request
import zipfile

ROOT = Path(__file__).resolve().parent
BUILD = ROOT / 'build'
SDK = Path(os.environ['ANDROID_HOME'])
BIN = Path(os.environ['JAVA_HOME']) / 'bin'
EXE = '.exe' if os.name == 'nt' else ''
TOOLS = max((p for p in (SDK / 'build-tools').iterdir()
             if p.name.startswith(('35.', '36.')) and p.name.replace('.', '').isdigit()),
            key=lambda p: tuple(map(int, p.name.split('.'))))
ANDROID = next(SDK / 'platforms' / f'android-{v}' / 'android.jar' for v in (35, 36)
               if (SDK / 'platforms' / f'android-{v}' / 'android.jar').is_file())
ZXING = BUILD / 'core-3.5.3.jar'
DIGEST = '8d8064c1636fdaef7189dd9055c7d59950a8940a12f2293956446ec3c109fd82'


def run(*args):
    subprocess.run(args, cwd=work, check=True)


def sign(*args):
    run(java, '-jar', TOOLS / 'lib/apksigner.jar', *args)


BUILD.mkdir(mode=0o700, exist_ok=True)
work = Path(tempfile.mkdtemp(dir=BUILD))
for var in ('TMP', 'TEMP', 'TMPDIR'):
    os.environ[var] = str(work)
java = BIN / ('java' + EXE)
aapt = TOOLS / ('aapt2' + EXE)
if not ZXING.exists():
    url = 'https://repo.maven.apache.org/maven2/com/google/zxing/core/3.5.3/' + ZXING.name
    with urllib.request.urlopen(url, timeout=30) as response:
        data = response.read(1024 * 1024)
    if sha256(data).hexdigest() != DIGEST:
        raise SystemExit('ZXing: неверная контрольная сумма')
    with ZXING.open('xb') as jar:
        jar.write(data)
if sha256(ZXING.read_bytes()).hexdigest() != DIGEST:
    raise SystemExit('ZXing: повреждён файл ' + str(ZXING))

run(aapt, 'compile', '--dir', ROOT / 'res', '-o', 'res.zip')
run(aapt, 'link', '-I', ANDROID, '--manifest', ROOT / 'AndroidManifest.xml',
    '--java', work, '-o', 'unsigned.apk', 'res.zip')
classes = work / 'classes'
classes.mkdir()
run(BIN / ('javac' + EXE), '-encoding', 'UTF-8', '-proc:none', '--release', '17',
    '-classpath', os.pathsep.join(map(str, (ANDROID, ZXING))), '-d', classes,
    work / 'dev/dsh/phone/R.java', *sorted((ROOT / 'src').glob('*.java')))
run(BIN / ('jar' + EXE), '--create', '--file', 'app.jar', '-C', classes, '.')
run(java, '-cp', TOOLS / 'lib/d8.jar', 'com.android.tools.r8.D8', '--release',
    '--lib', ANDROID, '--min-api', '30', '--output', work, 'app.jar', ZXING)
with zipfile.ZipFile(work / 'unsigned.apk', 'a', zipfile.ZIP_DEFLATED) as apk:
    for dex in work.glob('classes*.dex'):
        apk.write(dex, dex.name)
run(TOOLS / ('zipalign' + EXE), '4', 'unsigned.apk', 'aligned.apk')

key = BUILD / 'local.p12'
password = BUILD / 'local.pass'
if not key.exists():
    if not password.exists():
        with password.open('x', encoding='ascii') as f:
            f.write(secrets.token_hex(24))
    run(BIN / ('keytool' + EXE), '-genkeypair', '-keystore', key, '-storetype', 'PKCS12',
        '-storepass:file', password, '-alias', 'phone', '-keyalg', 'RSA', '-keysize', '3072',
        '-validity', '10000', '-dname', 'CN=Local Android Build')
sign('sign', '--ks', key, '--ks-pass', 'file:' + str(password), '--v4-signing-enabled',
     'false', '--out', 'phone.apk', 'aligned.apk')
sign('verify', '--verbose', 'phone.apk')
output = BUILD / 'phone.apk'
(work / 'phone.apk').replace(output)
print(output, output.stat().st_size, 'bytes')
