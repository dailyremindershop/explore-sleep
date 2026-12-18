# Explore Sleep

Quiz collectif sur le sommeil, avec un animateur sur ordinateur et des participants sur téléphone.

## Application publiée

https://dailyremindershop.github.io/explore-sleep/

## Fonctionnalités de la bêta multijoueur

- Création d'une salle avec code PIN à 6 chiffres
- QR code pour rejoindre depuis un téléphone
- Pseudos participants
- Synchronisation de la salle par Supabase Realtime Broadcast
- 12 questions avec quatre propositions
- Réponses enregistrées côté serveur
- Calcul du score selon la justesse et la rapidité
- Révélation de la bonne réponse, explication et source documentaire
- Podium final des trois premiers
- Classement final

## Architecture

- GitHub Pages : interface statique
- Supabase Database : salles, participants, questions, réponses et scores
- Supabase Edge Function `explore-sleep-api` : API serveur et validation des jetons
- Supabase Realtime : signal de rafraîchissement partagé entre les écrans

## Configuration

Le fichier `js/supabase-config.js` contient uniquement l'URL du projet et sa clé publishable. La clé secrète Supabase reste dans l'environnement Edge Functions et ne doit jamais être publiée dans le dépôt.

## Structure

- `index.html` : interface
- `css/style.css` : design responsive
- `js/app.js` : logique côté navigateur
- `js/supabase-config.js` : configuration publique Supabase
- `supabase/functions/explore-sleep-api/index.ts` : API serveur
- `assets/favicon.svg` : favicon

## Tables

Les tables `es_rooms`, `es_players`, `es_questions` et `es_answers` sont créées dans Supabase. RLS est activé et l'accès direct depuis les rôles anon/authenticated est révoqué ; les opérations passent par l'Edge Function.

## Déploiement

GitHub Pages publie la branche `main` depuis la racine du dépôt.

La fonction serveur est déployée dans le projet Supabase `dirorfetowvmwqxqewgl`, région `eu-west-1`.

## État

La base de données et la fonction Edge sont déployées. Les premières vérifications de schéma et de sécurité Supabase sont passées. Une session réelle sur plusieurs appareils reste à effectuer pour valider l'expérience de bout en bout.
