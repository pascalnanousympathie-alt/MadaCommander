# Mada Commander

Independent source repository for the paired-device Mada Commander MCP service and agent.

- Service and agent: [tools/mada-commander-public-mcp](tools/mada-commander-public-mcp/README.md)
- Public submission draft: [tools/mada-commander-publication](tools/mada-commander-publication/submission-20261213-draft/PREFLIGHT.md)
- Deployment migration and status: [PROJECT_STATUS.md](PROJECT_STATUS.md)

From the service directory, install the locked dependencies and run `npm run verify`. The complete CI workflow includes release rollback, isolated PostgreSQL tenant tests, media, Android, native and browser suites. No credentials or personal device configuration belong in this repository.
