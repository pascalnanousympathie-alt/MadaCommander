"""Extract a digest-verified, self-contained Mada agent into an empty private directory.
No links, devices, special modes, path traversal, package scripts or registry access.
Only the caller holding the agent update locks may activate the staged package.
"""
import hashlib
import json
import os
import pathlib
import shutil
import stat
import sys
import tarfile

def unpack(archive, digest, expected_size, version, destination):
    dst = pathlib.Path(destination)
    assert dst.is_dir() and not dst.is_symlink() and not list(dst.iterdir())
    st = os.lstat(archive)
    assert stat.S_ISREG(st.st_mode) and st.st_nlink == 1 and st.st_size == expected_size
    assert expected_size <= 20 * 1024 * 1024
    assert st.st_uid == os.getuid() and not (st.st_mode & 0o077)
    with open(archive, "rb") as raw:
        actual = os.fstat(raw.fileno())
        assert (actual.st_dev, actual.st_ino, actual.st_size) == (st.st_dev, st.st_ino, st.st_size)
        h = hashlib.sha256()
        for block in iter(lambda: raw.read(131072), b""):
            h.update(block)
        assert h.hexdigest() == digest
        raw.seek(0)
        with tarfile.open(fileobj=raw, mode="r:gz") as tar:
            members = []
            seen = set()
            total = 0
            for m in tar:
                name = m.name.rstrip("/") if m.isdir() else m.name
                parts = name.split("/")
                assert 1 <= len(name) <= 512 and parts[0] == "package"
                assert all(p not in ("", ".", "..") for p in parts)
                assert not any(ord(c) < 32 or ord(c) == 127 or c in "\\:" for c in name)
                assert m.isfile() or m.isdir()
                assert not (m.mode & 0o7000)
                assert m.size >= 0 and name not in seen
                assert len(members) < 5000
                total += m.size
                assert total <= 128 * 1024 * 1024
                seen.add(name)
                members.append((m, parts))
            for m, parts in members:
                target = dst.joinpath(*parts)
                if m.isdir():
                    target.mkdir(mode=0o700, parents=True, exist_ok=True)
                    continue
                target.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
                source = tar.extractfile(m)
                assert source is not None
                with source, target.open("xb") as output:
                    shutil.copyfileobj(source, output, length=131072)
                assert target.stat().st_size == m.size
                target.chmod(0o700 if m.mode & 0o111 else 0o600)
    root = dst / "package"
    pkg = json.loads((root / "package.json").read_text(encoding="utf-8"))
    catalogue = json.loads((root / "tool-catalog.json").read_text(encoding="utf-8"))
    assert pkg["name"] == "mada-commander-agent" and pkg["version"] == version
    assert pkg["bin"] == {"mada-commander": "agent.mjs"} and not pkg.get("scripts")
    assert catalogue["version"] == version
    assert len(catalogue["tools"]) == len({t["name"] for t in catalogue["tools"]}) == 190
    assert (root / "agent.mjs").is_file()
    print("Verified offline package", version)

if __name__ == "__main__":
    try:
        if len(sys.argv) != 6 or sys.flags.optimize:
            raise RuntimeError("Invalid offline extraction invocation")
        unpack(sys.argv[1], sys.argv[2], int(sys.argv[3]), sys.argv[4], sys.argv[5])
    except Exception:
        # Never relay archive names, raw paths, contents or exception details.
        print("Offline package extraction rejected.", file=sys.stderr)
        sys.exit(1)
