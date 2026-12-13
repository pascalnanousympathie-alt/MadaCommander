"""One idempotent daily backup invocation for a locally configured scheduler.
Production authorization, credentials and GPG recovery key remain local.
"""
import datetime
import fcntl
import hashlib
import json
import os
import pathlib
import re
import stat
import subprocess
import sys
import tempfile

def private_dir(p):
    s = os.lstat(p)
    if not stat.S_ISDIR(s.st_mode) or s.st_uid != os.getuid() or s.st_mode & 0o077 or os.path.realpath(p) != str(p):
        raise ValueError("Private backup directory required")

def private_file(p, limit=None):
    s = os.lstat(p)
    if not stat.S_ISREG(s.st_mode) or s.st_nlink != 1 or s.st_uid != os.getuid() or s.st_mode & 0o077 or (limit is not None and s.st_size > limit):
        raise ValueError("Unsafe backup state or archive")

def verify(root, name):
    if not re.fullmatch(r"mada-[0-9]{8}T[0-9]{6}Z-[A-Za-z0-9]{8}", name):
        raise ValueError("Invalid backup reference")
    directory = root / name
    private_dir(directory)
    manifest = directory / "manifest.sha256"
    archive = directory / "mada.dump.gpg"
    private_file(manifest, 256)
    private_file(archive)
    match = re.fullmatch(r"([a-f0-9]{64})  mada\.dump\.gpg\n", manifest.read_text())
    if not match:
        raise ValueError("Invalid backup checksum manifest")
    with archive.open("rb") as f:
        digest = hashlib.file_digest(f, "sha256").hexdigest()
    if archive.stat().st_size == 0 or digest != match.group(1):
        raise ValueError("Backup checksum mismatch")
    return digest

def sync_dir(directory):
    fd = os.open(directory, os.O_RDONLY | os.O_DIRECTORY)
    try:
        os.fsync(fd)
    finally:
        os.close(fd)

def daily(check=False):
    if os.environ.get("MADA_BACKUP_SCHEDULE_CONFIRM") != "YES" or os.environ.get("MADA_BACKUP_CONFIRM") != "YES":
        raise ValueError("Local backup scheduling confirmation required")
    for name in ("MADA_BACKUP_SERVICE","MADA_BACKUP_DATABASE","MADA_BACKUP_GPG_RECIPIENT","MADA_BACKUP_DIR"):
        if not os.environ.get(name):
            raise ValueError("Secure backup configuration incomplete")
    root = pathlib.Path(os.environ["MADA_BACKUP_DIR"])
    if not root.is_absolute():
        raise ValueError("Absolute private backup directory required")
    private_dir(root)
    if check:
        print("BACKUP_SCHEDULE_CONFIG_PRESENT; real connection not tested")
        return
    lock = root / ".mada-daily.lock"
    fd = os.open(lock, os.O_CREAT | os.O_RDWR | os.O_NOFOLLOW, 0o600)
    try:
        private_file(lock, 64)
        fcntl.flock(fd, fcntl.LOCK_EX | fcntl.LOCK_NB)
        day = datetime.datetime.now(datetime.timezone.utc).date().isoformat()
        marker = root / ".mada-daily-state.json"
        if marker.exists() or marker.is_symlink():
            private_file(marker, 4096)
            state = json.loads(marker.read_text())
            if set(state) != {"day","backup","sha256"} or not re.fullmatch(r"\d{4}-\d{2}-\d{2}", state["day"]) or state["day"] > day:
                raise ValueError("Invalid backup checkpoint")
            if state["day"] == day:
                if verify(root, state["backup"]) != state["sha256"]:
                    raise ValueError("Previously completed backup invalid")
                print("DAILY_BACKUP_ALREADY_VERIFIED")
                return
        script = pathlib.Path(__file__).resolve().with_name("backup-postgres.sh")
        p = subprocess.run(["bash", str(script)], capture_output=True, text=True, timeout=1850)
        match = re.fullmatch(r"ENCRYPTED_BACKUP_OK (mada-[0-9]{8}T[0-9]{6}Z-[A-Za-z0-9]{8})\n", p.stdout)
        if p.returncode or not match:
            raise ValueError("Encrypted backup failed")
        name = match.group(1)
        digest = verify(root, name)
        tmp = None
        try:
            fd2, tmp = tempfile.mkstemp(prefix=".mada-daily-", dir=root)
            with os.fdopen(fd2, "w") as out:
                json.dump({"day":day,"backup":name,"sha256":digest}, out)
                out.write("\n");out.flush();os.fsync(out.fileno())
            os.replace(tmp, marker)
            sync_dir(root)
        finally:
            if tmp and os.path.exists(tmp):
                os.unlink(tmp)
        print("DAILY_BACKUP_VERIFIED", day)
    finally:
        os.close(fd)

if __name__ == "__main__":
    try:
        if sys.flags.optimize or sys.argv[1:] not in (["--once"], ["--check"]):
            raise ValueError("Use --once or --check")
        daily(sys.argv[1] == "--check")
    except Exception:
        print("BACKUP_BLOCKED: verify local authorization, credentials, encryption key, directory and checkpoint.", file=sys.stderr)
        sys.exit(1)
