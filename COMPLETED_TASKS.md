# Asa misy porofo

|ID|Sata|Daty|Kinova|Sehatra voamarina sy porofo|
|---|---|---|---|---|
|MC-001|VERIFIED|2026-12-19|0.1.8|Fifindrana runit. Handover sy heartbeat samy hafa ora nampiseho agent iray velona. Voatahiry tsy mandeha ilay faharoa. Tsy porofo momba ny reboot Android izany.|
|MC-002|VERIFIED|2026-12-19|0.1.8|Plugin tena izy. Lisitry ny projets, Git, diagnostic, shell, famoronana dossier sy fichier, famakiana ary fanamarinana syntaxe. TEST_RESULTS.md.|
|MC-003|TESTED|2026-12-19|0.1.9|Reconnect sy Offline, tests/agent-contact.test.mjs sy tests/browser-local.mjs, Chromium miaraka amin’ny compte andrana.|
|MC-004|TESTED|2026-12-19|0.1.9|Assistant projets, alias, safidy tsy mazava, ZIP sy archive. tests/projects-assistant.test.mjs.|
|MC-005|TESTED|2026-12-19|0.1.9|Contrat du panneau sy session. tests/bridge-session.test.mjs sy tests/connection-http.test.mjs.|
|MC-006|TESTED|2026-12-19|0.1.9|Catalogue sy OAuth anonyme. tests/catalogue-auth.test.mjs ary MCP_MATRIX.csv.|
|MC-007|TESTED|2026-12-19|0.1.9|Upgrade sy rollback amin’ny catalogue mifanaraka amin’ny kinova. scripts/test-agent-release-install.mjs.|
|MC-008|VERIFIED|2026-12-19|0.1.8|Ny bouton Vérifier ma session Mada tao amin’ny /connection.html production dia nahamarina session web active.|
|MC-009|VERIFIED|2026-12-19|0.1.9|UPGRADE_PASS, worker iray taorian’ny restart runit, pairing voatahiry.|
|MC-010|VERIFIED|2026-12-19|0.1.9|Preview /api/health manamarina databaseConfigured, schemaReady ary publicBaseConfigured.|
|MC-011|TESTED|2026-12-19|0.1.9|Dossier dashboard sy routing. tests/web-folders.test.mjs, scripts/test-tenant-isolation.mjs, CI 50468172703.|
|MC-012|VERIFIED|2026-12-19|0.1.9|Agent vaovao sy serveur 0.1.8. Nifarana soa aman-tsara ny mada_mkdir sy mada_workspace_list tamin’ny chat, voamarina tamin’ny mada_job_status.|
|MC-013|VERIFIED|2026-12-19|0.1.8|ChatGPT Business Instant. Iframe v4 sy safidy enina niova, Annuler sy Réinitialiser niasa. Jereo TEST_RESULTS.|
|MC-014|VERIFIED|2026-12-19|0.1.9|Agent avy amin’ny iframe Instant. Lisitra projets 6, node --version succeeded, exit 0.|
|MC-015|TESTED|2026-12-19|0.1.9|URI panneau v4.1 sy famakiana v4 taloha. tests/connection-http.test.mjs, tests/bridge-session.test.mjs.|
|BR-001|VERIFIED|2026-12-19|0.2.0|Audit navigateur. Mbola 190 ny catalogue, 14 browser operations. Schema 380 voamarina.|
|BR-002|TESTED|2026-12-19|0.2.0|Tests browser-modes.test.mjs. Tsy mivoaka ho azy ny AUTO. Contract WebDriver synthétique, fanekena, isolation sy budget.|
|BR-003|IMPLEMENTED|2026-12-19|0.2.0|Panneau v4.2 FR/MG/EN ao lib/browser-panel.mjs. Test de logique amin’ny DOM synthétique.|
|BR-004|VERIFIED|2026-12-19|0.2.0|Linux Chromium. CI 50503757810, 14 operations, 3 tests, 2 AUTO sessions and cleanup via close. See TEST_RESULTS.|
