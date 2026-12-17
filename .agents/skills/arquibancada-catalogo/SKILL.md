---
name: arquibancada-catalogo
description: Expand and maintain Arquibancada Store's real football-shirt catalog using the repository's existing local pipeline. Use for authorized sourcing, product normalization, categorization, image matching, review, and batch-draft work.
---

# Arquibancada Store catalog work

Use this skill for product-catalog tasks in this repository. Prioritize adding real, correctly identified shirts to the existing catalog. Keep work focused on catalog data and its tooling; avoid unnecessary refactors, infrastructure, or storefront redesigns.

## Read the current architecture first

The public store is a static storefront whose product records live in `produtos.js`; `catalogo-config.js` defines its team and category taxonomy, while `script.js`, `index.html`, and `style.css` implement the customer experience. Local product photos are under `img camisas/`.

The catalog pipeline already exists in `tools/catalogo/`. Read its `README.md` and relevant modules/tests before changing catalog behavior. Extend this implementation; do not recreate it in another tool or add a second product schema without a demonstrated need. Its main pieces are:

- `normalization.mjs` and `candidate.mjs`: canonical teams, leagues, seasons, kit versions, provenance, and review flags.
- `duplicates.mjs` and `review.mjs`: duplicate candidates and human decisions; never merge or delete records automatically.
- `images.mjs`: image identity matching and separate authorization checks.
- `collection-engine.mjs` and `json-store.mjs`: paginated, resumable collection into local JSON, with source gates, checkpoints, and errors.
- `batch-import.mjs`: reviewed product drafts and constrained local batch export.
- Tests: `npm run catalog:test`; read-only compatibility audit: `npm run catalog:check`.

The default intermediate store is `data/catalogo-local/state.json`. Keep supplier records, checkpoints, and drafts there rather than mixing them into the live product file before review.

## Preserve the catalog and storefront

- Keep all 20 existing products, their IDs, and their current image files. Add or edit individual reviewed records; never replace the product array as a shortcut.
- Use the existing primary categories: Brasileirão, La Liga, Premier League, Bundesliga, Serie A, Ligue 1, Seleções, and Outros. Leagues without their own tab belong in Outros; do not add tabs for them.
- Treat Retrô as an additional classification. Preserve the club/selection and league as the primary classification. Drafts can carry `classificacoes: ['retro']` alongside the kit version.
- Include distinct seasons and kit versions (home, away, third, special) where the source supports them. Do not infer missing seasons, versions, countries, or identities; send uncertain records to review.
- Keep the store price at `preco: 130` (R$ 130,00) and the initial availability at `disponibilidade: 'encomenda'`. Use `pronta_entrega` only when that availability has been explicitly confirmed.
- Preserve the green-and-white identity, responsive layout, existing page structure, and WhatsApp ordering flow. Do not change public UI files unless the requested catalog feature actually requires a storefront behavior change.
- Keep the published storefront independent of suppliers: it must not fetch supplier feeds or rely on remote supplier image URLs at runtime. Store only reviewed product data and permitted local image paths in the public catalog.
- Do not write to Firestore, Storage, or other remote Firebase services, and do not deploy, unless the user explicitly requests that separate action.

## Source and image permissions

Use only a source whose access and reuse conditions support the planned collection. Prefer an official supplier export or documented feed. For public-web collection, confirm the source's terms and that its `robots.txt` permits the intended paths. The existing collector requires documented approval; retain that gate. Never bypass authentication, CAPTCHA, blocks, rate limits, or use an undocumented/private API.

Keep source identity, product URLs, capture time, and authorization evidence as provenance. If no legitimate automated feed is available, explain the viable alternatives before connecting a collector; do not assume that a visible catalog is permission to scrape it.

Match photos by the product identity: canonical club or selection, season, and kit version. A shared club name or crest alone is insufficient. Record each image's origin and authorization separately from its identity match. Do not download, transform, embed, or hotlink an image without adequate documented reuse permission. For approved imagery, keep a local store asset and point the published catalog to that local path.

## Review and batch preparation

Normalize incoming source rows through the existing candidate pipeline. Preserve the raw source fields and supplier offer separately from the store's fixed retail price. Route ambiguous team, league, season, version, image, or duplicate matches to the corresponding review queue. Keep human decisions and their evidence in the local store.

Build batch drafts with `buildPublicProductDraft` or `exportBatchDrafts`. Draft generation is not publication: inspect `review.required`, confirm product identity and image rights, and keep unresolved records out of any approved catalog update. The export helper is limited to `data/catalogo-local/`; do not bypass that boundary or write test/source records into `produtos.js`.

The current public Retro filter still checks `versao === 'Retrô'`. A separate `classificacoes: ['retro']` field in a draft does not by itself make a Retro home/away shirt appear in that tab. If the user asks for that storefront behavior, make the smallest compatible filter change and preserve the kit version and primary category.

## Validation

For catalog-tool changes, run the relevant existing tests and `npm run catalog:check`. Use isolated synthetic data for end-to-end tests; store it in a temporary directory, never in the live product file, and remove it in a `finally` cleanup. Verify the 20-product count and image paths remain intact. Report any access or image-rights limitation rather than weakening the source or image gates.
