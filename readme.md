**Archive.** Le site courant est [anisayari.com](https://anisayari.com/). Pour une recette Notion, utiliser uniquement un espace fictif. La recherche remplace son index de titres en même temps que le plan des pages publiques ; le total compte toutes les réponses mais seuls vingt titres sont transmis.

# Blog d’Anis Ayari

Node 24 est la version utilisée pour les contrôles. Depuis la racine du dépôt, exécuter `npm ci --ignore-scripts` puis `npm run dev`. Les contrôles de livraison sont `npm test`, `npm run typecheck`, `npm run lint` et `npm run build`. Après compilation, `npm start` lance le rendu local.

Sans configuration, la page d’accueil affiche des liens publics et indique que le carnet est indisponible. Pour activer les articles, fournir `NEXT_PUBLIC_NOTION_PAGE_ID` avec l’identifiant d’une page volontairement publique. Ne jamais mettre de jeton privé dans une variable transmise au navigateur. Les descendants sont contrôlés de nouveau avant affichage. La recherche, le plan du site et le flux reposent sur cette même sélection.

Les articles, le flux RSS et le plan de site partagent un index public renouvelé toutes les 60 secondes. Les titres en double et les noms de routes réservés utilisent l’identifiant de l’article dans leur adresse. Les médias sont signés après vérification des pages. Une erreur de signature laisse le texte accessible.

Un article absent de l’index renvoie une erreur 404. Si le carnet ne peut pas être actualisé, les articles et flux renvoient une erreur 503 avec un délai de nouvelle tentative de 60 secondes. Les essais de panne et de confidentialité utilisent des données synthétiques. Vérifier séparément le rendu du véritable carnet avant publication.

## Origine du projet

Le projet a été initialisé à partir du [modèle Next.js Notion Starter Kit](https://github.com/transitive-bullshit/nextjs-notion-starter-kit).
