# Mada Commander 0.2.1 — Cloud sur la branche Preview

La passerelle HTTPS se déploie avec la branche Vercel Preview. Elle ne dépend d’aucun processus GPT Work. L’URL reste utilisable tant que cet alias, la fonction et sa base restent actifs. Le déploiement de production ne fournit pas cette fonctionnalité.

- GET /api/cloud indique la présence du paquet et de la configuration de base. Ce statut ne valide pas un rendu authentifié.
- L’agent 0.2.1 doit déjà être jumelé au même serveur Preview. La variable MADA_WEBDRIVER_ORIGIN conserve la priorité pour les installations qui utilisent leur propre WebDriver. Le jumelage production ne sert jamais au Preview.
- Sélectionner Cloud Browser dans le formulaire, puis Example ou Mada. Confirmer le démarrage. L’agent envoie uniquement le choix du site et la confirmation à son serveur via son authentification habituelle. Aucun nouveau secret à partager dans le chat.
- Le serveur récupère une page publique fixe sans cookies ni redirections, au maximum 512 Kio. Un Chromium éphémère sans scripts de page ni sous-ressources lit le titre. Seuls trois libellés de titre sont admis. Le navigateur est fermé après la lecture. Reconnecter relit le résultat pendant deux minutes. Fermer efface ce résultat. L’interface ne donne pas de session de navigation libre.
- Au maximum trois demandes par agent et douze au total sur une fenêtre de 24 heures. Les erreurs de rendu consomment aussi le quota. Le plan Vercel existant et ses limites s’appliquent. Aucun achat automatique.
- Google OAuth reste nécessaire pour ouvrir une nouvelle session ChatGPT. Configurer le client web de test côté Google et ses variables GOOGLE_OAUTH_CLIENT_ID et GOOGLE_OAUTH_CLIENT_SECRET uniquement dans le Preview concerné, puis redéployer. Ne jamais placer les valeurs dans le dépôt. Retour autorisé exact pour cet alias

  https://mada-commander-public-mcp-git-preview-agent-conta-8bc995-nanou3.vercel.app/oauth/google/callback

- Contrôler /api/health et les tests de connexion sur les deux comptes. Vérifier le domaine séparément avant publication. Ne pas révoquer le jumelage existant pour tester une nouvelle connexion.
