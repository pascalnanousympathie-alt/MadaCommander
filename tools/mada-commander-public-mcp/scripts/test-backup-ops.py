import datetime as dt
import hashlib
import json
import pathlib
import runpy
import tempfile
import unittest

ops=runpy.run_path(str(pathlib.Path(__file__).resolve().with_name("backup-ops.py")))
UTC=dt.timezone.utc
NOW=dt.datetime(2026,1,2,12,tzinfo=UTC)
NAME="mada-20260102T010000Z-Ab123456"

class BackupOps(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.root=pathlib.Path(self.tmp.name)/"source"
        self.dest=pathlib.Path(self.tmp.name)/"external"
        self.root.mkdir(mode=0o700);self.dest.mkdir(mode=0o700)
        self.archive=self.root/NAME
        self.archive.mkdir(mode=0o700)
        self.data=b"synthetic ciphertext fixture"
        self.digest=hashlib.sha256(self.data).hexdigest()
        self.write(self.archive/"mada.dump.gpg",self.data)
        self.write(self.archive/"manifest.sha256",(self.digest+"  mada.dump.gpg\n").encode())
        self.marker=self.root/".mada-daily-state.json"
        self.write(self.marker,json.dumps({"day":"2026-01-02","backup":NAME,"sha256":self.digest}).encode())
    def write(self,path,data):
        path.write_bytes(data);path.chmod(0o600)
    def test_verified_and_stale(self):
        self.assertEqual(ops["health"](self.root,NOW)["status"],"ok")
        self.assertEqual(ops["health"](self.root,NOW+dt.timedelta(days=2))["status"],"stale")
    def test_missing_marker(self):
        self.marker.unlink()
        self.assertEqual(ops["health"](self.root,NOW)["status"],"missing")
    def test_digest_corruption(self):
        self.write(self.archive/"mada.dump.gpg",b"corrupt")
        self.assertEqual(ops["health"](self.root,NOW)["status"],"invalid")
        with self.assertRaises(ValueError):ops["copy_verified"](self.root,self.dest,False)
    def test_symlink_rejected(self):
        source=self.archive/"mada.dump.gpg"
        source.unlink()
        source.symlink_to(self.marker)
        self.assertEqual(ops["health"](self.root,NOW)["status"],"invalid")
    def test_separate_volume_required(self):
        with self.assertRaises(ValueError):ops["copy_verified"](self.root,self.dest)
    def test_copy_and_dedup_without_private_key(self):
        self.write(self.root/"unrelated-recovery-material",b"synthetic never copied")
        self.assertEqual(ops["copy_verified"](self.root,self.dest,False)["status"],"copy_verified")
        self.assertEqual({p.name for p in (self.dest/NAME).iterdir()},{"mada.dump.gpg","manifest.sha256"})
        self.assertEqual(ops["copy_verified"](self.root,self.dest,False)["status"],"already_verified")
        self.write(self.dest/NAME/"mada.dump.gpg",b"different")
        with self.assertRaises(ValueError):ops["copy_verified"](self.root,self.dest,False)
        self.assertEqual((self.dest/NAME/"mada.dump.gpg").read_bytes(),b"different")
    def test_monitor_transition_dedup_and_recovery(self):
        calls=[]
        def send(status):
            calls.append(status);return "submitted"
        self.assertEqual(ops["monitor"](self.root,True,send,NOW)["status"],"ok")
        stale=NOW+dt.timedelta(days=2)
        ops["monitor"](self.root,True,send,stale);ops["monitor"](self.root,True,send,stale)
        ops["monitor"](self.root,True,send,NOW);ops["monitor"](self.root,True,send,NOW)
        self.assertEqual(calls,["stale","ok"])
        self.assertEqual((self.root/".mada-health.json").stat().st_mode&0o777,0o600)
    def test_future_archive_rejected(self):
        self.assertEqual(ops["health"](self.root,NOW-dt.timedelta(days=2))["status"],"invalid")

if __name__=="__main__":
    unittest.main()
