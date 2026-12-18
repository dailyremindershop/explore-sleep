# Backend Supabase — Explore Sleep

Projet Supabase : `dirorfetowvmwqxqewgl`
Région : `eu-west-1`
Edge Function : `explore-sleep-api`

## Tables

- `es_rooms`: PIN, statut de la partie, question courante et hash du jeton animateur.
- `es_players`: pseudo, score, salle et hash du jeton participant.
- `es_questions`: questions, propositions, index correct et explication.
- `es_answers`: réponse sélectionnée, exactitude, temps de réponse et points.

RLS est activé sur toutes les tables. Les rôles navigateur `anon` et `authenticated` n'ont aucun droit direct sur ces tables. Seule la fonction Edge utilise la clé serveur.

## API Edge

Toutes les actions passent par `supabase/functions/explore-sleep-api/index.ts` :

- `create_room`
- `join_room`
- `get_state`
- `start`
- `submit_answer`
- `reveal`
- `next`
- `end`

Les jetons animateur et participants sont générés aléatoirement côté serveur ; seuls leurs hash sont conservés en base.

## Realtime

Le client utilise un canal Broadcast public dont le sujet contient l'UUID non prédictible de la salle. Les messages ne contiennent aucune réponse ni donnée de score : ils signalent uniquement aux autres écrans de recharger l'état auprès de l'API, qui vérifie le jeton.

## À vérifier avant un usage à grande échelle

- Test réel sur plusieurs appareils et navigateurs.
- Limitation anti-abus des tentatives de PIN et des appels API.
- Politique de conservation / nettoyage des salles et réponses.
- Vérification des quotas Realtime et Edge Functions selon l'affluence.
