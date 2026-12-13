#!/usr/bin/env python3
"""Build a minimal draft submission ZIP; never copy credentials or reviewer notes."""
import argparse
import hashlib
import json
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile

ROOT = Path(__file__).resolve().parent
FILES = ("plugin.json", "mcp.json", "assets/logo.svg")
CANONICAL = "https://mada-commander-public-mcp.vercel.app"

def load(rel):
    p = ROOT / rel
    if p.is_symlink() or not p.is_file() or p.resolve().parent != (ROOT / rel).parent.resolve():
        raise ValueError("Unexpected package file: " + rel)
    return p.read_bytes()

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    data = {name: load(name) for name in FILES}
    m, c = json.loads(data["plugin.json"]), json.loads(data["mcp.json"])
    x = m["extensions"]["com.openai"]
    i, r = x["interface"], x["review"]
    assert m["name"] == "mada-commander"
    assert i["logo"] == i["composerIcon"] == "./assets/logo.svg"
    assert b"<svg" in data["assets/logo.svg"] and b"viewBox" in data["assets/logo.svg"]
    assert len(r["test_cases"]["positive"]) == 5 and len(r["test_cases"]["negative"]) == 3
    assert len(c["mcpServers"]) == 1
    server = c["mcpServers"]["mada-commander"]
    auth = server["extensions"]["com.openai"]["auth"]
    assert server["type"] == "streamable-http" and server["url"] == CANONICAL + "/mcp"
    assert auth["type"] == "oauth" and auth["client"] == {"mode":"cimd"}
    assert auth["authorizationUrl"] == CANONICAL + "/oauth/authorize"
    assert auth["tokenUrl"] == CANONICAL + "/oauth/token"
    assert not server.get("headers")
    assert "apps" not in x and "hooks" not in x
    assert not any(k in r for k in ("test_credentials", "reviewer_instructions"))
    blockers = []
    if "REPLACE_" in i["developerName"]: blockers.append("verified publisher identity")
    if not r.get("demo_recording_url"): blockers.append("real reviewer video URL")
    blockers += ["portal domain verification, reviewer account, current scan and approval must be verified separately"]
    # Never overwrite a previous archive. The ZIP contains the portable root files only.
    with ZipFile(args.output, "x", compression=ZIP_DEFLATED) as z:
        for name in FILES: z.writestr(name, data[name])
    with ZipFile(args.output) as z:
        assert tuple(z.namelist()) == FILES and z.testzip() is None
        assert all(z.read(name) == data[name] for name in FILES)
    print(json.dumps({"status":"DRAFT_NOT_APPROVED", "files":list(FILES),
        "sha256":hashlib.sha256(args.output.read_bytes()).hexdigest(),
        "bytes":args.output.stat().st_size,"structural_validation":"PASS",
        "blockers":blockers}, indent=2))

if __name__ == "__main__":
    main()
