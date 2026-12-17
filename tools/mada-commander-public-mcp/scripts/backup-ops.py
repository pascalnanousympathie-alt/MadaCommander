"""Private local backup health, notifications and verified external-volume copy.
No credential, recovery key, decrypted dump or production query is exported.
"""
import argparse
import datetime as dt
import fcntl
import json
import os
import pathlib
import re
import runpy
import shutil
import subprocess
import sys
import tempfile

UTC=dt.timezone.utc
DAILY=runpy.run_path(str(pathlib.Path(__file__).resolve().with_name("backup-daily.py")))
private_dir,private_file,verify,sync_dir=(DAILY[n] for n in ("private_dir","private_file","verify","sync_dir"))
ARCHIVE=re.compile(r"mada-([0-9]{8}T[0-9]{6}Z)-[A-Za-z0-9]{8}")
MAX_AGE=30*3600

def read_checkpoint(root):
    private_dir(root)
    marker=root/".mada-daily-state.json"
    private_file(marker,4096)
    s=json.loads(marker.read_text())
    if set(s)!={"day","backup","sha256"} or not re.fullmatch(r"[0-9a-f]{64}",s["sha256"]):
        raise ValueError("Invalid backup checkpoint")
    match=ARCHIVE.fullmatch(s["backup"])
    if not match:
        raise ValueError("Invalid archive reference")
    stamp=dt.datetime.strptime(match.group(1),"%Y%m%dT%H%M%SZ").replace(tzinfo=UTC)
    # An export crossing midnight may have a timestamp on the following UTC day.
    day=dt.date.fromisoformat(s["day"])
    if not 0<=(stamp.date()-day).days<=1:
        raise ValueError("Checkpoint date mismatch")
    if verify(root,s["backup"])!=s["sha256"]:
        raise ValueError("Checkpoint digest mismatch")
    return s,stamp

def health(root,now=None):
    now=now or dt.datetime.now(UTC)
    try:
        private_dir(root)
        marker=root/".mada-daily-state.json"
        if not os.path.lexists(marker):
            return {"status":"missing"}
        s,stamp=read_checkpoint(root)
        age=int((now-stamp).total_seconds())
        if age < -300:
            return {"status":"invalid"}
        return {"status":"ok" if age<=MAX_AGE else "stale","backup":s["backup"],
                "sha256":s["sha256"],"bytes":(root/s["backup"]/"mada.dump.gpg").stat().st_size,
                "ageSeconds":max(0,age),"verifiedAt":now.isoformat()}
    except (OSError,ValueError,TypeError,KeyError,AssertionError):
        return {"status":"invalid"}

def notify(status):
    tool=shutil.which("termux-notification")
    if not tool:
        return "unavailable"
    message="Mada backup is verified again." if status=="ok" else "Mada backup requires attention: "+status+"."
    try:
        r=subprocess.run([tool,"--id","mada-backup-health","--title","Mada Commander backup","--content",message],
                         stdin=subprocess.DEVNULL,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL,timeout=10)
        return "submitted" if r.returncode==0 else "failed"
    except (OSError,subprocess.TimeoutExpired):
        return "failed"

def monitor(root,send=False,notifier=notify,now=None):
    private_dir(root)
    lock=root/".mada-health.lock"
    fd=os.open(lock,os.O_CREAT|os.O_RDWR|os.O_NOFOLLOW,0o600)
    try:
        private_file(lock,64)
        fcntl.flock(fd,fcntl.LOCK_EX|fcntl.LOCK_NB)
        old={}
        state=root/".mada-health.json"
        if os.path.lexists(state):
            private_file(state,4096)
            old=json.loads(state.read_text())
            if not isinstance(old,dict) or old.get("status") not in {"ok","missing","stale","invalid"}:
                raise ValueError("Invalid previous health state")
        current=health(root,now)
        status=current["status"]
        if send and (status!="ok" or old.get("status") not in (None,"ok")):
            same=old.get("status")==status
            if same and old.get("notification")=="submitted":
                current["notification"]="submitted"
            else:
                current["notification"]=notifier(status)
        temp=None
        try:
            fd2,temp=tempfile.mkstemp(prefix=".mada-health-",dir=root)
            with os.fdopen(fd2,"w") as f:
                json.dump(current,f,separators=(",",":"));f.write("\n");f.flush();os.fsync(f.fileno())
            os.replace(temp,state);sync_dir(root)
        finally:
            if temp and os.path.exists(temp):os.unlink(temp)
        return current
    finally:
        os.close(fd)

def copy_verified(root,destination,require_separate=True):
    private_dir(root)
    private_dir(destination)
    if root==destination or root in destination.parents or destination in root.parents:
        raise ValueError("Destination must not overlap backup root")
    if require_separate and root.stat().st_dev==destination.stat().st_dev:
        raise ValueError("Separate filesystem required; choose an authorized external mount")
    s,stamp=read_checkpoint(root)
    lock=destination/".mada-external-copy.lock"
    fd=os.open(lock,os.O_CREAT|os.O_RDWR|os.O_NOFOLLOW,0o600)
    try:
        private_file(lock,64)
        fcntl.flock(fd,fcntl.LOCK_EX|fcntl.LOCK_NB)
        target=destination/s["backup"]
        if os.path.lexists(target):
            if verify(destination,s["backup"])!=s["sha256"]:
                raise ValueError("Existing external archive differs; no overwrite")
            return {"status":"already_verified","backup":s["backup"],"sha256":s["sha256"]}
        target.mkdir(mode=0o700)
        made=[]
        try:
            # Ciphertext first; checksum manifest is published only after data is synced.
            for name in ("mada.dump.gpg","manifest.sha256"):
                source=root/s["backup"]/name
                private_file(source,256 if name=="manifest.sha256" else None)
                out=target/name
                with source.open("rb") as inp,out.open("xb") as f:
                    made.append(out)
                    os.fchmod(f.fileno(),0o600)
                    shutil.copyfileobj(inp,f,1024*1024);f.flush();os.fsync(f.fileno())
            if verify(destination,s["backup"])!=s["sha256"]:
                raise ValueError("Copied archive digest differs")
            sync_dir(target);sync_dir(destination)
        except BaseException:
            # Remove only files created by this invocation. Never overwrite a prior copy.
            for out in reversed(made):
                out.unlink(missing_ok=True)
            target.rmdir()
            raise
        return {"status":"copy_verified","backup":s["backup"],"sha256":s["sha256"]}
    finally:
        os.close(fd)

def main():
    if sys.flags.optimize:
        raise ValueError("Run without optimization")
    os.umask(0o077)
    parser=argparse.ArgumentParser()
    parser.add_argument("--root",required=True,type=pathlib.Path)
    group=parser.add_mutually_exclusive_group(required=True)
    group.add_argument("--status",action="store_true")
    group.add_argument("--monitor",action="store_true")
    group.add_argument("--copy",action="store_true")
    parser.add_argument("--notify",action="store_true")
    parser.add_argument("--destination",type=pathlib.Path)
    parser.add_argument("--confirm",action="store_true")
    a=parser.parse_args()
    if not a.root.is_absolute() or a.notify and not a.monitor or (a.destination is not None or a.confirm) and not a.copy:
        raise ValueError("Invalid backup operation")
    if a.copy:
        if not a.confirm or a.destination is None or not a.destination.is_absolute():
            raise ValueError("Explicitly confirm an authorized private external mount")
        result=copy_verified(a.root,a.destination)
    else:
        result=monitor(a.root,a.notify) if a.monitor else health(a.root)
    print(json.dumps(result,separators=(",",":")))
    return 0 if result["status"] in {"ok","copy_verified","already_verified"} else 1

if __name__=="__main__":
    try:
        sys.exit(main())
    except Exception:
        print('{"status":"blocked","reason":"backup_integrity_or_destination_check_failed"}')
        sys.exit(1)
