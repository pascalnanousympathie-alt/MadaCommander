"""Read-only Preview checks. Requires curl and Python jsonschema. No credentials."""
import concurrent.futures, csv, json, subprocess, sys, tempfile
from pathlib import Path
from jsonschema import Draft202012Validator

base = "https://mada-commander-public-mcp-git-fix-v4-bounded-reco-b61fca-nanou3.vercel.app"
version = json.loads((Path(__file__).resolve().parents[1]/"package.json").read_text())["version"]

def request(path, data=None, status=200):
    with tempfile.TemporaryDirectory() as d:
        h = Path(d)/"headers"
        cmd = ["curl", "-q", "-sS", "--max-time", "35", "-D", str(h), "-w", "\n%{http_code}", base+path]
        if data is not None:
            cmd.extend(["-H", "Content-Type: application/json", "-H", "Accept: application/json, text/event-stream", "--data-binary", json.dumps(data)])
        body, code = subprocess.check_output(cmd).rsplit(b"\n", 1)
        if int(code) != status:
            raise RuntimeError(f"{path}: HTTP {code.decode()}")
        return (json.loads(body) if body else None), h.read_text().lower()

def rpc(method, params, status=200):
    data = dict(jsonrpc="2.0", method=method, params=params)
    if status != 202:
        data["id"] = 1
    body, headers = request("/mcp", data, status)
    if status == 202:
        return
    assert body["id"] == 1 and body["jsonrpc"] == "2.0"
    if status == 401:
        assert body["error"]["code"] == -32001
        assert 'www-authenticate: bearer' in headers and 'resource_metadata="'+base+'/.well-known/oauth-protected-resource"' in headers
        return
    return body["result"]

def catalogue():
    tools = rpc("tools/list", {})["tools"]
    assert len(tools) == len({t["name"] for t in tools}) == 190
    writer = csv.writer(sys.stdout)
    writer.writerow(["tool","input","output","scope","readOnly","destructive","openWorld"])
    for t in tools:
        for key in ("inputSchema","outputSchema"):
            Draft202012Validator.check_schema(t[key])
        assert t["securitySchemes"] == [{"type":"oauth2","scopes":["mada:workspace"]}]
        flags = [t["annotations"][k] for k in ("readOnlyHint","destructiveHint","openWorldHint")]
        assert all(type(f) is bool for f in flags) and not all(flags[:2])
        assert t["name"].startswith("mada_")
        writer.writerow([t["name"],"OK","OK","mada:workspace",*flags])

def resource():
    uri = rpc("resources/list", {})["resources"][0]["uri"]
    item = rpc("resources/read", {"uri":uri})["contents"][0]
    assert item["uri"] == uri and "html" in item["mimeType"] and "<html" in item["text"].lower()

def metadata():
    doc = request("/.well-known/oauth-protected-resource")[0]
    assert doc["resource"] == base and base in doc["authorization_servers"]
    assert "mada:workspace" in doc["scopes_supported"]
    auth = request("/.well-known/oauth-authorization-server")[0]
    assert auth["issuer"] == base and "S256" in auth["code_challenge_methods_supported"]

def cloud():
    assert request("/api/cloud")[0]["auth"] == "paired-agent"
    request("/api/cloud", {}, 401)

if __name__ == "__main__":
    if not __debug__:
        raise RuntimeError("Do not disable assertions")
    init = rpc("initialize", dict(protocolVersion="2025-06-18", capabilities={}, clientInfo=dict(name="mada-qa",version="1")))
    rpc("notifications/initialized", {}, 202)
    with concurrent.futures.ThreadPoolExecutor(3) as pool:
        tasks = [pool.submit(fn) for fn in (resource,metadata,cloud,catalogue,
            lambda: rpc("tools/call", {"name":"mada_list_projects","arguments":{}}, 401))]
        for task in tasks:
            task.result()
    print("Preview reported version",init["serverInfo"]["version"],file=sys.stderr)
    assert init["serverInfo"]["version"] == version, "Preview version mismatch"
