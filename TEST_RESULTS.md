# Fitsapana • 2026-12-19

[GitHub Actions 50503757810](https://github.com/pascalnanousympathie-alt/MadaCommander/actions/runs/50503757810) • c7c4376 • BR-004. Four jobs passed, including native Windows and macOS lifecycle checks and synthetic backup restoration. 206/206 unit tests. 3/3 Chromium tests on Linux, including 14 browser operations and a real 2,265 byte PNG. Two AUTO sessions started, clicked the demo control and closed in 1,525 ms combined. Peak RSS of the Node test process was 80,088 KiB, excluding the separate Chromium processes. Linux fixture installation 0.1.3 → 0.2.0 → 0.1.3 retained configuration. No conclusion about Android browser memory or cloud availability follows from these checks.

## 0.2.0 • 2026-12-19

BR-001–003. 29 tests ciblés réussis localement. Schémas 380 vérifiés. Tests de contrat avec un transport WebDriver simulé et une interface synthétique. Le lanceur Chromium du poste local ne trouvait pas le binaire. Les tests Chromium natifs sont confiés à la CI. Le test parse5 nécessite la vraie dépendance en CI.

La sonde Termux ARM64 a identifié Chromium 149 et un seul worker. L’exécution sur page synthétique n’a pas fourni de résultat exploitable. Aucune mesure de pic mémoire Android ne peut en être déduite.

## MC-013 sy MC-014 • ChatGPT Business Instant • 2026-12-19

Production v4. Nohavaozina tao Settings ny tools an’ilay plugin connecté. Rehefa nahazo Tools refreshed dia nampiasaina ny Try in chat sy mada_connection_help irery. Niseho ny iframe Connexion sécurisée. Niova ny toromarika ho an’ny Google, OTP, API key, passkey, coffre local sy récupération. Annuler nanakana ny dingana, Réinitialiser namerina ny safidy voalohany. Tsy nisy secret nampidirina.

Charger mes projets connectés nahazo valiny enina. Taorian’ny fanekena ny baiko node --version dia queued aloha. Vérifier le résultat tamin’ilay job ihany no nahazo succeeded, exit 0, v26.4.0. Tsy nosokafana ny shell interactif. Tsy mbola voaporofo ny Work na ny bokotra Vérifier la session MCP amin’ny Preview v4.1.

Ny andrana taloha etsy ambany dia tantara. MC-013 no sata farany momba ny rendu Instant.

## 1eabe8c • [CI 50468172703](https://github.com/pascalnanousympathie-alt/MadaCommander/actions/runs/50468172703)

Nandalo ireo jobs efatra, tests 203/203 ary contrôles 55. Nandalo ny isolation PostgreSQL kaonty roa sy ny opérations dashboard. Naverina teo an-toerana ny tests 12 momba ny dossier, heartbeat, connexion, catalogue ary assistant. Tsy porofon’ny OAuth Google Preview ireo.

Agent 0.1.9 avy amin’ny archive SHA256 d9dba45cebce5ebac50242e10bb168e45838a63ee866f4b5f6613123cd76d3cb. UPGRADE_PASS sy restart service. Dossier fanampiny tao amin’ny workspace no nosedraina tamin’ny chat. Tsy alias fahafito izany. Tsy nisy iframe voamarina.

## MC-002 sy MC-008 • production 0.1.8

Ny chat Instant tamin’ny plugin dia nahazo lisitry ny projets, git_status, git --version ary printf tamin’ny exit 0. Voaray ny diagnostic Node sy Git. Tsy hita tamin’ny diagnostic ny npm. Tsy nisy ny dossier andrana tamin’ny voalohany, ka tsy nahomby ny famakiana sy fanoratana. Rehefa nampiasaina ny mada_mkdir dia nahazo valiny SUCCEEDED ny famoronana dossier, ny fanoratana fichier vaovao, ny famakiana ny votoaty marina ary ny node --check. Voamarina tamin’ny mada_job_status ireo asa efatra. Tsy nanaovana overwrite. Ny job efa failed dia mijanona ao amin’ny historique.

Tao amin’ny chat, ny mada_connection_help dia nanome rohy. Ny session web ihany no voamarina. Tsy nahitana panneau intégré na fampidirana secret.

## MC-003 hatramin’ny MC-007 • Preview 0.1.9

[Actions 50465158008](https://github.com/pascalnanousympathie-alt/MadaCommander/actions/runs/50465158008) amin’ny d8ddcf7144cbbcaf3dcde18a1d9956901796e751. Nandalo ny verify miaraka amin’ny tests 201, media 28, Android 1, native 10 ary navigateur 2. Chromium tena izy no nampiasaina tamin’ny écran 390 × 844 sy kaonty ary contact andrana. Voasedra ny filaharan’ny bokotra sy ny famaliana contact vaovao. Tsy natao tamin’ny pairing an’ny mpampiasa izany.

Ny PostgreSQL mitokana dia nandalo ny isolation, PKCE, révocation, quotas ary suppression de compte. Nandalo ireo fanamarinana 55 momba ny accès public. Tsy nahita vulnérabilité fantatra ny npm audit tamin’io run io. Nandalo ny backup sy restauration chiffrée tamin’ny angona noforonina. Ny fitsapana POSIX dia mampiasa processus tena izy sy session misaraka. Tsy novohana ny terminal interactif an’ny agent velona.

Ny test catalogue-auth dia niantso ny fitaovana 190 tsirairay tamin’ny HTTP tsy misy OAuth ka nahazo 401 sy -32001. Samy nandalo Draft 2020-12 ny schema input sy output 380. Ao amin’ny MCP_MATRIX.csv, TESTED dia ho an’ny schema sy 401 ihany. Ny suite mifandray dia manondro fitsapana vondrona. Tsy manaporofo ny fahombiazan’ny antso tsirairay avy amin’ny chat ny suite. Ny colonne chat dia mikasika ny 0.1.8.

Ny environnement local dia tsy manana parse5 sy saxes tena izy. Nandalo tao amin’ny CI niaraka amin’ny dépendances napetraka ireo fitsapana DOM sy XML. Tsy nampidirina tao amin’ny package ireo substituts local.
