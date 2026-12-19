# Asa mbola misokatra

|ID|Sata|Daty|Kinova|Porofo sy fepetra hamaranana|
|---|---|---|---|---|
|MC-101|BLOCKED|2026-12-19|0.1.9|Preview DB, schema sy URL voamarina. Google OAuth tsy voaomana. Tsy nisokatra ny console Google Cloud. Client Preview manokana sy callback /oauth/google/callback amin’ny URL an’ilay branche no ilaina, arahin’ny sign-in amin’ny kaonty andrana roa.|
|MC-102|BLOCKED|2026-12-19|0.1.9|Instant production v4 VERIFIED MC-013 sy MC-014. Work mbola voafetra noho ny quota. Hamarino ny v4.1 amin’ny Preview rehefa vita MC-101, ny session MCP sy reprise rehefa avy nanao login tena izy.|
|MC-103|BLOCKED|2026-12-19|0.1.9|Voasedra ny service restart. Mbola mila reboot Android tena izy, fitsapana perte réseau, fanamarinana worker tokana sy heartbeat vaovao aorian’izany.|
|MC-104|IN_PROGRESS|2026-12-19|0.1.9|MCP_MATRIX.csv no mandrefy ny fitsapana. Hamarino misaraka ny asa rehetra manana “Tsy voamarina”, ny annulation sy timeout amin’ny plugin ary ny terminal amin’ny session nahazo alalana.|
|MC-105|IN_PROGRESS|2026-12-19|0.1.9|Vita ny famoronana sy fitetezana dossier ao amin’ny dashboard Preview. Mbola mila fanamarinana amin’ny kaonty Preview, safidy graphique ho an’ny dossier ivelany, import GitHub tena izy, fifindrana projet amin’ny chat ary fandikana feno.|
|MC-106|BLOCKED|2026-12-19|0.1.9|Tsy voamarina ny domaine, identité éditeur, compte démo, consentement sy rescan. Mitaky fanavahana mazava ny accès public sy privé, review ary alalana manokana ny publication.|
|MC-107|BLOCKED|2026-12-19|0.1.9|Nahazo alalana misy fepetra. Nolavin’ny fanaraha-maso mandeha ho azy ny staged production. Tehirizo ny production ankehitriny mandra-pahavitan’ny validation OAuth, isolation, smoke sy rollback araka ny DEPLOYMENT_AUTOMATION.md. Tsy misy promotion mandeha ho azy.|
|BR-101|BLOCKED|2026-12-19|0.2.0|Android visible. Intent neken’ny OS teo aloha. Mila fanamarinana écran sy fifehezana UI nahazo alalana. Tsy manidy ny navigateur personnel ny agent.|
|BR-102|IN_PROGRESS|2026-12-19|0.2.0|Headless. Hamarino sandbox, fin de processus, RAM, capture ary cleanup amin’ny Android. Tsy azo ny vokatra farany tamin’ny sonde ELF. Tsy mbola misy profil permanent, multi-onglets, téléchargement externe na limite CPU/RAM stricte.|
|BR-103|BLOCKED|2026-12-19|0.2.0|Cloud. Mila passerelle WebDriver HTTPS mitokana sy tsy andoavam-bola, TTL, quota ary egress voafehy. Hamarino amin’ny navigateur distant tena izy ny navigation, capture, timeout sy suppression.|
|BR-104|BLOCKED|2026-12-19|0.2.0|Panneau v4.2. MC-101 aloha. Hamarino ny session, safidy, valiny, arrêt ary reconnexion ao ChatGPT. Tsy ampy ny test DOM.|
