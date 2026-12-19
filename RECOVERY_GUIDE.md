# Fampiasana sy fanarenana

## Navigateur • Preview 0.2.0

Dans Connexion sécurisée, ouvrez Navigateur, sélectionnez la langue, puis Connecter et le projet. Tester interroge les prérequis. Résultat vérifie le même job. Orange signifie configuration ou essai requis. Démarrer demande une seconde validation. Après la réponse, Arrêter ou Fermer la session puis Résultat. Reconnecter vérifie la session connue sans rejouer le lancement. Si le résultat est inconnu, consultez l’historique. Une session visible se ferme directement dans Android.

- AUTO et Headless restent locaux. Le propriétaire active MADA_ENABLE_BROWSER_QA=1 sur l’agent. Sur Android, MADA_CHROMIUM_EXECUTABLE doit désigner le binaire natif approuvé, avec sandbox actif. Démo locale utilise une page synthétique. Projet local lit index.html sans activer ses scripts. Le moteur accepte également un répertoire et un fichier HTML autorisés via MCP. Pas d’accès au profil personnel. Une session locale, expiration après dix minutes d’inactivité. Contrôle au démarrage de 400 MiB de mémoire libre et 256 MiB de stockage temporaire. Ces seuils ne plafonnent pas la consommation.
- Visible utilise MADA_VISIBLE_PACKAGE configuré localement parmi com.android.chrome, org.mozilla.firefox et com.opera.browser. Les seules pages disponibles sont example.org et la page publique Mada. Android peut refuser la demande.
- Cloud est désactivé par défaut. Réserver MADA_WEBDRIVER_ORIGIN à une passerelle HTTPS privée dédiée sans frais. Configurer MADA_WEBDRIVER_FREE=1 uniquement après vérification du coût nul. Fournir MADA_WEBDRIVER_TOKEN dans le coffre de service local. Ne jamais le joindre au chat. La passerelle doit isoler chaque profil, imposer un délai maximal de 120 s même après perte du client, filtrer les destinations et limiter les ressources. Trois créations maximum par processus. Aucun fichier de projet transmis. Consultation du titre et clôture via WebDriver. Ne pas exposer un port Chrome ou Selenium brut à Internet.
- Pour revenir en arrière, fermer les sessions, contrôler leur disparition auprès de la passerelle, puis restaurer l’ancienne version validée et son déploiement, sans effacer le pairing.

## Raha rohy ihany no hita ao ChatGPT

1. Ao Settings → Plugins, fidio ny Mada Commander mifandray amin’ny kaontinao. Raha misy anarana mitovitovy, zahao ny Connected accounts sy ny URL faranana /mcp. Aza manao Disconnect na mamafa pairing.
2. Raha mpitantana ianao dia tsindrio Refresh tools ary andraso ny Tools refreshed. Ao View details fidio Try in chat.
3. Alefaso irery ny fangatahana « Asehoy ao amin’ity chat ity ny panneau interactif mada_connection_help amin’ny {}. Aza mandefa baiko. »
4. Andraso ny Connexion sécurisée. Safidio Mada Commander, avy eo ny dingana ilaina. Ao amin’ny fournisseur ihany no idiranao. Raha tsy misy iframe, ampiasao ny guide web etsy ambany ary raketo ny client sy kinova.
5. Ao Commandes et terminal, Charger mes projets connectés no fitsapana famakiana. Raha efa queued ny baiko dia Vérifier le résultat ihany no tsindriana. Aza averina alefa ilay baiko.

## Agent tokana • 0.1.9

Aorian’ny reboot dia hamarino fa worker iray sy heartbeat vaovao no hita, ary mandeha ny fitetezana ny workspace. Aza averina alefa ny Stable. Raha manafina ilay profil diso ny routing dia miverena amin’ny déploiement teo aloha voamarina. Aza fafana ny pairing na averina mandeha ho azy ny asa tapaka.

Ao amin’ny dashboard vaovao dia misafidiana ilay workspace nahazo alalana, mamoròna dossier amin’ny anarany ary andraso ny valiny farany. Misy toerana ho an’ny alias 40. Afaka mampiasa dossier maromaro ao amin’ny workspace iray.

## Fidirana

Ampiasao ny [guide](https://mada-commander-public-mcp.vercel.app/connection.html) raha rohy no asehon’ny chat. Eo amin’ny tranonkala ofisialy an’ny mpamatsy ihany no ampiasana ny OTP, Google na passkey. Ampiasao ny coffre local nahazo alalana ho an’ny secret. Aza alefa amin’ny chat ny code de pairing.

## Fitaovana

Jereo ny Devices sy ny fotoana farany nifandraisana. Ao amin’ny 0.1.9 dia tsindrio Reconnect eo akaikin’ny Revoke mba hiandry valiny vaovao avy amin’ilay pairing. Raha Offline foana dia jereo ny tambajotra sy ny service amin’ilay fitaovana. Raha runit no mitantana azy dia jereo amin’ny sv status mada-commander aloha. Raha io ihany no service voafidy, tsy misy worker hafa ary voamarina ny launcher dia azo alefa amin’ny sv up mada-commander. Aza alefa miaraka amin’ny supervise hafa. Aza manao Revoke ho fanandramana reconnect.

## Projets

Amin’ny agent 0.1.9, ampiasao ny General workspace na alefaso eo an-toerana ny mada-commander projects. Safidio ny nomerao hamoronana projet, hisafidianana dossier, hanafarana ZIP na dépôt GitHub public. Mijanona eo amin’ny fitaovana ny lalana. Ny snapshot dia tsy manao git clone ary tsy mandefa script. Ny archive ZIP dia voafetra 16 MiB, 2 000 entrées ary 64 MiB aorian’ny extraction. Raha hiova projet dia lazao ny anarany, ary hamafiso ny safidy raha mitovy anarana. Ho an’ny fichier vaovao dia hamarino aloha ny dossier parent.

## Asa tapaka sy rollback

Jereo ny job status sy ny vokatra tena nisy teo amin’ilay fitaovana. Aza averina ho azy ny asa tsy fantatra fiafarana. Aza mamafa lock na journal. Raha tsy mbola vita ny job, aza ajanona an-tery ny worker. Tehirizo amin’ny toerana privé ny configuration sy ny historique. Raha mila rollback, ampiasao ny version voatahiry sy voamarina amin’ny agent iray ihany. Hamarino indray ny pairing, ny lisitry ny projets ary ny diagnostic iray. Aza averina velomina ny profil taloha.

Ho an’ny serveur dia ampiasao ny déploiement farany voamarina raha misy alalana production. Avereno amin’ny base mitokana ihany aloha ny sauvegarde. Zahao ny isan’ny lignes, ny isolation sy ny accès alohan’ny fanoloana. Jereo koa ny AGENT_INSTALL.md sy PRIVATE_OPERATIONS.md ao amin’ny tools/mada-commander-public-mcp.
