# API

L'API publique est servie par `backend/api/main.py`. En production et en local navigateur, elle passe par le proxy `web` sous `/api/*` et `/auth/*`.

## Authentification

| Methode | Chemin | Description |
| --- | --- | --- |
| `POST` | `/auth/login` | Verifie le mot de passe et pose le cookie de session |
| `POST` | `/auth/logout` | Supprime la session courante |
| `GET` | `/auth/status` | Retourne `200` si la session est valide, sinon `401` |

Payload login :

```json
{
  "password": "secret",
  "remember": false
}
```

Erreurs importantes :

- `401` : mot de passe invalide ou session absente.
- `429` : trop d'echecs de login depuis la meme IP.

## Articles

| Methode | Chemin | Description |
| --- | --- | --- |
| `GET` | `/api/articles` | Liste paginee des articles (FTS5 + filtres) |
| `POST` | `/api/articles/save` | Sauvegarde et extrait une URL externe a la volee |
| `GET` | `/api/articles/{article_id}` | Detail complet d'un article (+ `related_articles`) |
| `POST` | `/api/articles/{article_id}/reextract` | Relance l'extraction HTML/texte sur l'URL |
| `POST` | `/api/articles/{article_id}/rescore` | Remet l'article en file de scoring IA |
| `POST` | `/api/articles/{article_id}/read` | Marque lu |
| `POST` | `/api/articles/{article_id}/unread` | Marque non lu |
| `POST` | `/api/articles/read-all` | Marque une selection comme lue |
| `POST` | `/api/articles/batch-read` | Marque une liste d'IDs comme lus (utilise par Briefing) |
| `POST` | `/api/articles/{article_id}/bookmark` | Bascule le bookmark |
| `POST` | `/api/articles/{article_id}/feedback` | Enregistre like/dislike/neutre (invalide cache scorer) |
| `POST` | `/api/articles/{article_id}/ask` | Stream une reponse IA multi-tours (contexte 24k + `selected_text`) |

Filtres usuels sur `GET /api/articles` :

- `status`: `unread`, `read`, `all`
- `sort`: `score`, `date`
- `limit`, `offset`
- `category`, `feed_id`, `tag`
- `bookmarked=true`
- `min_score`
- `lens`: `latest`, `opinions`, `debates`, `practical`, `deep`
- `search`: recherche FTS5 BM25 avec operateurs `tag:`, `feed:`, `score:>`, `has:highlights` et `search_snippet`

Payload feedback :

```json
{
  "value": 1
}
```

Valeurs : `1` pour positif, `-1` pour negatif, `0` pour retirer le feedback.

## Feeds

| Methode | Chemin | Description |
| --- | --- | --- |
| `GET` | `/api/feeds` | Liste les feeds avec metriques ROI (`avg_score`, `high_signal_count`, `unread_count`) et sante (`last_error`, `consecutive_failures`) |
| `POST` | `/api/feeds` | Ajoute un feed (avec auto-discovery RSS/Atom sur une URL de site) |
| `PUT` | `/api/feeds/{feed_id}` | Modifie nom, categorie ou etat actif d'un feed |
| `DELETE` | `/api/feeds/{feed_id}` | Desactive un feed |
| `POST` | `/api/feeds/opml` | Importe des feeds depuis OPML |
| `POST` | `/api/feeds/starter-packs` | Ajoute ou reactive des packs curates (`domains`) ou des sources ciblees (`feed_urls`) du catalogue sans supprimer les flux existants |

## Profil de scoring, Onboarding & Briefing

| Methode | Chemin | Description |
| --- | --- | --- |
| `GET` | `/api/settings/scoring-profile` | Recupere le profil lecteur (`configured`, `reader_name`, `reader_role`, `reading_depth`, `preferred_language`, `selected_domains`, sujets, `boost_keywords`, `mute_keywords`) |
| `PUT` | `/api/settings/scoring-profile` | Met a jour le profil, marque `configured=true` et invalide le cache `scorer` |
| `GET` | `/api/settings/starter-packs` | Liste les packs de flux RSS par domaine proposes lors de l'onboarding |
| `POST` | `/api/settings/onboarding/complete` | Finalise l'onboarding : enregistre le profil, active les packs de sources choisis et re-queue optionnellement les articles recents |
| `GET` | `/api/briefings` | Historique des briefings |
| `GET` | `/api/briefings/latest` | Dernier briefing genere |
| `POST` | `/api/briefings/generate?hours=24` | Genere un briefing sur 24h, 48h ou 168h (adapte au profil lecteur et a sa langue) |

Payload creation :

```json
{
  "url": "https://example.com/feed.xml",
  "name": "Example",
  "category": "Infra"
}
```

## Digest, stats et temps reel

| Methode | Chemin | Description |
| --- | --- | --- |
| `GET` | `/api/digest` | Articles recents classes par score |
| `GET` | `/api/stats` | Statistiques de lecture |
| `GET` | `/api/stream` | Flux Server-Sent Events |

Message SSE :

```json
{
  "type": "new_article",
  "data": {
    "id": 123,
    "feed_id": 4,
    "title": "Example",
    "score": 8.4,
    "tags": ["kubernetes"],
    "summary_bullets": ["..."]
  }
}
```

Les evenements `new_article` sont emis apres persistance du score par la route
interne de scoring. Un article cree mais encore `score IS NULL` ne doit pas etre
interprete comme un nouvel article score par le flux temps reel.

## Highlights

| Methode | Chemin | Description |
| --- | --- | --- |
| `GET` | `/api/highlights` | Hub global de tous les highlights (`color`, `search`, `limit`, `offset`) |
| `GET` | `/api/articles/{article_id}/highlights` | Liste les highlights d'un article |
| `POST` | `/api/articles/{article_id}/highlights` | Cree un highlight |
| `PUT` | `/api/articles/{article_id}/highlights/{highlight_id}` | Modifie couleur/note |
| `DELETE` | `/api/articles/{article_id}/highlights/{highlight_id}` | Supprime un highlight |

Payload creation :

```json
{
  "selected_text": "texte selectionne",
  "prefix_context": "avant",
  "suffix_context": "apres",
  "color": "yellow",
  "note": "optionnel"
}
```

Couleurs autorisees : `yellow`, `green`, `blue`, `purple`.

## Routes internes

Ces routes doivent toujours recevoir `X-Internal-Secret: <API_SECRET>`.

| Methode | Chemin | Utilise par |
| --- | --- | --- |
| `GET` | `/api/internal/feeds` | `poller` (inclut `etag` et `last_modified`) |
| `GET` | `/api/internal/feedback-examples` | `scorer` (inclut `highlighted_tags`) |
| `GET` | `/api/internal/scoring-profile` | `scorer` |
| `GET` | `/api/internal/articles/exists` | `poller` |
| `POST` | `/api/internal/articles` | `poller` |
| `POST` | `/api/internal/feeds/{feed_id}/fetched` | `poller` (met a jour ETag/Last-Modified/erreurs) |
| `POST` | `/api/internal/scoring/claim` | `poller` scoring worker |
| `POST` | `/api/internal/articles/{article_id}/score-failed` | `poller` scoring worker |
| `GET` | `/api/internal/scoring/stats` | operations |
| `POST` | `/api/internal/scoring/requeue-failed` | operations |
| `POST` | `/api/internal/articles/{article_id}/score` | `scorer` |

Contrats internes :

- `POST /api/internal/articles` cree l'article avant le scoring et retourne
  `{"id": ..., "created": false}` pour les doublons URL/titre recent. Les
  nouveaux articles sont initialises avec `scoring_status="queued"`.
- `POST /api/internal/scoring/claim` reclame un lot d'articles `queued`/`retry`
  ou `processing` avec lock expire. La route passe les lignes en
  `processing`, incremente `score_attempts`, pose `score_locked_at`, puis
  retourne `{"items": [...]}`. Chaque item porte `feed_name` et
  `feed_category`, transmis au scorer pour nommer la source dans le prompt.
- `POST /api/internal/articles/{article_id}/score-failed` nettoie le lock et
  passe l'article en `retry` avec `next_score_attempt_at`, ou `failed` apres
  `SCORING_MAX_ATTEMPTS`. Avec `{"rate_limited": true, "retry_after_seconds": N}`
  (quota du provider LLM), l'article repasse en `retry` dans `N` secondes et la
  tentative comptee par le claim est rendue.
- `GET /api/internal/scoring/stats` ajoute `llm_usage_24h` et `llm_usage_7d` :
  somme des `score_details.llm_usage` des articles scores sur la fenetre
  (appels, latence, tokens, cout) et moyennes par article. Les appels d'un
  scoring finalement en echec n'y figurent pas; ils sont journalises par le
  scorer.
- `POST /api/internal/scoring/requeue-failed?limit=100` remet des articles
  `failed` sans score en `queued` apres correction de configuration ou de
  modele LLM.
- `POST /api/internal/articles/{article_id}/score` est idempotent pour le meme
  article : il remplace `score`, `score_details_json`, `tags_json`,
  `summary_bullets_json` et `reason`, marque `scoring_status="done"`, renseigne
  `scored_at`, puis diffuse le SSE `new_article`.
- `score IS NULL` est le signal d'un article non score ou a relancer. Les clients
  ne doivent pas assimiler cette valeur a `0`.
- Les workers doivent journaliser leurs echecs et compter sur une relance/requeue
  plutot que recreer l'article.

## Services internes

| Service | Methode | Chemin | Description |
| --- | --- | --- | --- |
| `extractor` | `POST` | `/extract` | Extrait titre, texte, HTML, images, auteur, canonical |
| `scorer` | `POST` | `/score` | Score un article puis poste le resultat a l'API |
| `scorer` | `GET` | `/health` | Sante du service scorer |

Contrat `extractor /extract` :

- `content_text` est le champ canonique pour scoring et recherche.
- `content_html` est du HTML de lecture non fiable cote navigateur; il doit etre
  rendu seulement par les composants prevus pour cela.
- `extraction_failed=true` indique un fallback faible, pas une erreur HTTP du
  endpoint.
- `discussion_url` (optionnel en entree) : si l'URL ou `discussion_url` pointe
  vers un thread Hacker News (`news.ycombinator.com/item?id=...`), l'extracteur
  recupere les points, le nombre de commentaires et les top commentaires via
  l'API HN Algolia et les ajoute en `<aside class="hn-discussion">` ainsi que
  dans `content_text`.

Contrat health/version :

- `/api/health` est public et doit rester utilisable par Docker sans auth.
- Le payload minimal historique est `{"status":"ok"}`.
- `scorer /health` expose `scoring_version`; c'est le point rapide pour verifier
  qu'un rebuild du scorer a bien pris le code de calibration courant.
- Si des metadata de build/runtime sont ajoutees, les docs operations doivent
  verifier leur coherence apres `docker compose up -d --build`.

## Routes admin

| Methode | Chemin | Description |
| --- | --- | --- |
| `DELETE` | `/api/admin/articles/broken` | Supprime des articles corrompus ou sans titre utile |
| `POST` | `/api/admin/normalize-urls` | Normalise les URLs existantes et fusionne des doublons |

Ces routes sont protegees par session, mais pas par role distinct. A utiliser avec prudence.
