# Explore Sleep

Quiz de culture générale sur le sommeil, conçu pour être animé sur ordinateur et suivi depuis les téléphones des participants.

## Préversion actuelle

- Interface responsive ordinateur / mobile
- Mode animateur et mode participant
- Génération d'un code de salle côté interface
- Quiz de 15 questions avec correction et explication
- Prévisualisation du déroulé des questions

## Limitation actuelle

Cette première livraison est une préversion front-end. Les sessions ne sont pas encore synchronisées entre plusieurs appareils. Le mode multijoueur nécessite un projet Supabase, une configuration des tables et politiques RLS, puis l'activation de Supabase Realtime.

## Publication GitHub Pages

Dans le dépôt : **Settings → Pages → Deploy from a branch → main → / (root)**.

Le site sera publié à l'adresse :

https://dailyremindershop.github.io/explore-sleep/

## Structure

- `index.html` : application
- `css/style.css` : styles
- `js/questions.js` : questions et explications
- `js/app.js` : interactions
- `supabase/schema.sql` : à ajouter lors de la configuration du backend temps réel
