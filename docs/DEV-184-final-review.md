# DEV-184 · Milestone 2 removal hardening and independent review

15 December 2026 · Local release candidate · Previous record preserved in [DEV-184.md](DEV-184.md).

## Updated scope for manual cleanup

The review below records an earlier build. For the current local candidate, release only the matching CRM and API changes. Exclude the experimental public frontend branch. The API no longer requests catalogue-wide cache invalidation. The public site reads individual sitemap slugs on each request. Warm pages may still serve previous content until normal refresh.

Use App Users to select one confirmed spam or test account by email or UUID. Filtering by “Has partner → No” is useful for empty registrations. Verification status alone never selects a target. Partners keeps the underlying login. Only App Users can request full account removal in the UI.

An archived offer or studio, payment provider configuration on the affected studio, customer booking (including cancelled), trial history, issued pass, order, payment review, customer note or inquiry blocks cleanup. No forced teaching detachment. Exclusive files may be deleted after commit. Shared references, including those from archived offers, protect a file. A database backup does not restore a Cloudinary file.

Production metadata was read without application rows. Revision `dblog001` has `passes.is_purchasable` and requires `payment_review_items.order_id`. It has no `payment_review_items.booking_id`. Keep that schema unchanged. Do not copy the old local database schema into production.

Final focused local run on disposable PostgreSQL 15 at `dblog001` passed 46 backend cases, 10 browser checks across both CRM builds and 13 integrated confirmations. The only observed column difference from production in the fresh test schema was the default for `instructors.is_published`. Production defaults to false. No schema change is needed for removal.

With unmodified public website `41e6f86`, warm the XML before cleanup, then read it again. The local run dropped the removed workshop, course, retreat, instructor and studio paths and kept the sampled neighbors. Warm direct URLs for all four offer kinds and the instructor still rendered cached details immediately after removal. The managed studio returned 404. No cache purge or live storage calls were made in this run.

For a quick read-only sitemap check, pass the local website port and expected paths. Use a plus for a surviving link and a minus for a removed one. Substitute the fixture slugs in use.

```bash
M2_WEB_PORT=49122 node tests/m2-sitemap.mjs +/wyjazdy/riverretreat -/wyjazdy/amberretreat
```

## Historical review before simplification

## Decision and scope

**NOT READY FOR RELEASE.** The reproduced data-loss, obsolete notification and warm-cache defects passed their local retests. The release gate that remains open is public visibility after an unsuccessful or incomplete cache refresh. The local site accepted all nine authenticated refreshes, but a failed callback leaves a committed deletion and potentially stale public data. There is no durable invalidation queue. Hosting topology, delivery to the intended site, invalidation across replicas and a safe operational recovery path on that hosting setup are unverified. A release must also reconcile the payment-review schema variant with the intended target. This review does not certify production, backups, or provider behavior.

Reviewed the Milestone 2 descriptions, prompts, criteria and available comments for DEV-137, DEV-179 through DEV-185, and DEV-138. Used Linear read-only. No remote changes, deployment, production tests, migration runs, production services or live delivery transports. The approved recent-changes design and public account validation contracts remain unchanged.

## Tested revisions and files

| Repository and path | Branch | Implementation baseline → incoming head | Tested head before this report |
| --- | --- | --- | --- |
| `/home/sviatobor/projects/wy-crm` | `feat/m2-crm-cleanup` | `6283b78` → `d027460` | `c7ea2e5e8bc6a9d3590be3f5c0331438ba66d0bf` |
| `/tmp/wy-backend-cleanup` | `feat/m2-crm-cleanup` | `c5248f1` → `f32595f` | `21882a7b5a4d6ba2c7309d4689000556a56d4cbf` |
| `/tmp/wy-web-m2` | `fix/m2-removal-visibility` | local origin/master `e4ac1c874ae23b3f7efe629c9541c59c2b7798b5` | `d1d80966103dcb9a888f94a64eddc50bb2c8d8c9` |

The incoming CRM commits `2e06345`, `3d89904`, `d027460` and backend commits `3304ae6`, `f11e940`, `f32595f` remain intact. The original backend checkout at `/home/sviatobor/projects/joga_yoga/wy-backend`, the public checkout at `/home/sviatobor/projects/joga_yoga/wy-frontend` on `fix/blog-seo-production` at `948a63f`, and the nested CRM clone were left in place. No generated route edits.

Files changed during this review, relative to each incoming head:

* CRM `8eeee55` changed `src/features/crm-admin/removal-dialog.tsx` and `src/services/api.ts`. Commits `8468623` and `c7ea2e5` changed `tests/m2-fixtures.py`, `tests/m2-integration.mjs`, `tests/m2-postgres.sh` and `tests/m2-benchmark.py`. This report is the only subsequent file.
* Backend `21882a7` changed `src/app/api/main.py`, `src/app/crm/schemas/removal.py`, `src/app/crm/services/{catalogue_cache,removal,removal_media}.py`, `src/app/services/{event_organizer,notifications}.py`, `tests/test_crm_removals.py` and `tests/test_crm_removal_safety.py`.
* Public frontend `d1d8096` changed `src/app/api/catalogue-refresh/route.ts` and `src/lib/api/{eventDetailFetch,getCityDirectory,getClassTemplateDetail,getPublicStudios}.ts`.

## Independent audit and corrections

| Severity | Evidence and cause | Correction and retest |
| --- | --- | --- |
| Critical | On the local schema variant a cancelled booking with a reimbursement review had zero blockers. Deleting the class removed the review through an unmapped booking FK with ON DELETE CASCADE. Only studio and resolver were checked. | Added read-side detection of the optional booking key on payment reviews. PostgreSQL row-to-JSON returns NULL when the key is absent. Affected booking and review now survive a blocked confirmation. PASS on the variant with the FK. |
| High | Nested financial outcomes referenced bookings outside the old notification filter. Core deletes also bypass the ORM hook that preserves legacy trial evidence. | Match structured outcome booking IDs and block financial history. Block a legacy trial whose only evidence would disappear. A separate trial history row survives series removal and blocks full customer removal. PASS. |
| High | One pending access-granted message survived a partner-only removal. Neither the third-party studio nor recipient account was removed. | Include recipient-bound partner permissions and invitation types, typed resource IDs and organizer link IDs. Hold ambiguous legacy organizer notices for review. Match nested session IDs and block mixed obligations. PASS with real worker claim and mocked renderer and transport. |
| High | After the underlying API removal a fresh Chromium context still rendered the retreat detail and listing. The live sitemap had already dropped it. Cached detail exceptions could also lose their type in a production build. | Authenticated post-commit tag expiry and serializable missing results across the Next cache boundary. PASS on a local production build. Rollout delivery remains a gate. |
| High | Failed external deletes were only counted. A lost receipt left no operator-level asset list. Certificate labels could be treated as storage keys. | Correlate failures with a revision prefix and encrypted asset identifier. Extract only structured certificate image IDs, include review photos among references, recheck after commit. PASS including timeout and lost response. |
| Medium | Large previews repeated broad media scans and expanded date IDs into thousands of SQL parameters. | Stream grouped reference projections for four or more candidates, filter out irrelevant terminal notices, use array comparisons for dates and bounded delete batches. PASS under the measured load. |
| Low, pre-existing | A malformed persisted email makes the public account response model reject that user's own authenticated read. | Separate follow-up below. No automatic repair or change to input validation. |

### Authorization and transaction review

The CRM admin router checks SUPERADMIN on both calls. Confirmation locks and rereads the active staff account, then rebuilds the graph under NOWAIT row locks. The server signs staff, target, scope, options, exact row identities, row contents, updates, retained dependencies, affected media and preview consequences. Equal counts cannot authorize a different graph. A new review is required after changed ownership, booking, association, notification or media eligibility. Nine obsolete CRM delete routes reject direct deletion even with force. Studio full-list PATCH cannot omit an existing room or instructor membership. CRM staff administration and unrelated Orders actions retain their existing separate endpoints.

All applicable owner grants are evaluated together. Manager access, historical creator, organizer credit and teaching alone do not confer ownership. A direct shared target blocks, while a departing owner can leave a co-owned branch with an independent owner. The plan explicitly orders updates and Core deletes and checks affected key counts. The bridge compared all mapped primary keys and non-auto-updated column values before and after each operation, including links, against the locked plan. It also checked independent fixture identities, account rights and public behavior. This comparison catches unexpected implicit deletes and SET NULL changes. It cannot prove the business policy solely from the plan or cover unmapped columns. One after-commit event was required per successful removal. No writes appeared in preview snapshots.

## Isolation and verification environment

* The only shared database input was a read-only schema-only export of the local public schema. No table data, ACL, owner, comments, security labels or migration history were copied. The isolated fixture omits the already existing public namespace creation statement. No dump is committed. Local revision marker `drenew001` did not imply exact ORM equivalence. Comparison across 65 model tables found extra `passes.is_purchasable` and `payment_review_items.booking_id`. The latter has a real cascading FK. No application model, DDL, migration, index, constraint or production configuration changes are in these diffs.
* Each isolated run created a fresh PostgreSQL 15 container with a RAM data directory, no TCP listener or published ports and Docker networking disabled. The backend image `wy-backend:local` mounted the worktree read-only, with networking disabled. The harness checked database `m2_isolated`, socket directory `/var/run/postgresql`, current database and an empty users table before fixture creation. All write targets used generated synthetic IDs. No shared startup, import, migration or seed script was invoked.
* Local production bundles used an intercepted CRM API prefix, the real FastAPI app, synthetic signed sessions and a loopback-only browser proxy over Unix sockets. The site ran Next.js 16.4.6 with Cache Components, normal TTLs and production compilation. Only build-time font delivery was stubbed. External storage, mail rendering, delivery and provider interactions were mocked or isolated. No live credentials or real user session were used. Test processes and disposable databases were stopped after verification.

## Regression matrix and exact outcomes

Labels below represent distinct synthetic primary keys. PASS means the stated checks ran, without implying exhaustive coverage of every possible data combination.

| Issue | Expected effect | Observed result |
| --- | --- | --- |
| DEV-137 | Zero, three and more than ten records. Global ten with deterministic ties, separate user and partner, claim time, future start ignored, unclaimed Directory rows excluded. | PASS. Removing an eligible record admitted the next one. Both links for all six types, Back, reload, legacy Overview and Analytics, editor restrictions, sidebar and Orders control passed. No demo widget was restored. |
| DEV-179 | Cancel or close, missing or incorrect revision, another staff member, revoked role, substituted dependency, changed association, new booking or new owner must leave the branch intact. | PASS. Wrong staff or target and changed plans refused. Concurrent grant lock and overlapping second confirmation returned 409. An independent reader saw the prior complete branch during writes. One commit won. |
| DEV-180 | Delete offer E, its exclusive details, schedule, moved date, resolved booking, single-context handled inquiry, read link, pending session notice and unique photo. Keep sibling E2, room, customer, teacher, shared photo and surviving dates. | PASS for retreat, workshop, course and regular template. Active booking, attendance, financial evidence and pending handoff blocked. Removed schedule sync rejected the missing schedule. Public slug feeds and rendered cards cleared. |
| DEV-181 | Remove only membership A–T and its invitation. B–T survives. Remove teaching only after explicit consent. Preserve occupied rooms and shared locations. | PASS. Free room and location deleted, occupied room blocked, parent resolved children in the same transaction. Independent user and other instructor stayed accessible. |
| DEV-182 | Delete A with two rooms, series and resolved bookings. Keep personal teacher, independent accounts and B. Clear stale preferences and setup jobs, restore setup only after final managed studio. | PASS. Two-room regression, past and moved dates, running lease, pending-job claim after deletion, remaining manager rights and fresh account UI checked. Independent Directory listing returned and suppression held. |
| DEV-183 | Remove P and exclusive workspace, standalone, archived and private records and generated profile draft. Preserve linked U, third-party site S, co-owned event, transferred resource and neighbor. | PASS across no-studio, Solo and multi-studio variants. Removed grant and queued notice vanished. The account offered creation of a new Partner. |
| DEV-185 | Remove U alone or U plus the explicitly confirmed P branch. Keep similar neighbor, staff, and unrelated accounts. Refuse independent obligations. | PASS for stable identity, malformed address, duplicate name, verified and unverified examples, managed user, full branch, stale token 401 and usable search after removal. No multi-select deletion. Public malformed account follow-up remains. |
| DEV-184 | Abort before delivery, lose the result after commit, interrupt child deletion or fail immediately before commit. No automatic replay. | PASS in isolated cases. The room required a fresh review after interruption. A lost response after a provider timeout produced one commit and one mocked storage call. Both injected database errors rolled back. Overall sign-off remains BLOCKED. |
| DEV-138 | Repeat existing operational controls in development and production. | PASS. Three Back and three Cancel cycles without mutations, loading/error recovery, draft preservation, reassignment, permission, Directory, keyboard, search and zoom controls. |

### History, notification and worker checks

The protected fixture held an issued pass, purchase order, completed payment, queued refund and open customer inquiry. The studio, full owner account and customer operations blocked. Separate cases covered attendance, legacy trial eligibility, customer notes in another studio, review records, financial outcomes and unresolved dependencies. An issued pass or linked booking usage blocks deletion. No payment, refund or dispute was initiated. A resolved, single-context offer inquiry is intentionally removable under the existing policy. Independent customer history is protected.

For the removed partner's access to another owner's studio the counterexample went from one stale queued notice to zero. A valid same-resource owner notice, a personal verification notice for the retained user and independent CRM OTP survived. On full account removal account-bound notices left with the account. The worker claimed only the expected remaining IDs. A sending notice blocked removal. With cleanup in progress an independent worker skipped the locked row. A late failure restored the exact grant and pending notice. One roster removal left the other roster invitation alone. New organizer notices carry the exact organizer link ID. A legacy ambiguous organizer notice can require operator resolution. Matching uses structured identity and notification type, never names, address strings or free text.

## Production-mode website and recovery

**PASS on a single local instance.** Both the removed and surviving synthetic offer sets were published via the existing CRM PATCH handlers. Instructor publication used the partner publication endpoint. A second managed studio was created through the normal studio domain service with an independent Directory binding. Chromium verified visibility before deletion, warmed lists and details, confirmed via the production CRM, reloaded existing pages and opened fresh contexts. The first run used a numeric loopback binding that broke the city rewrite to localhost even before removal. Repeating with a matching localhost bind and URL yielded HTTP 200 on the city route before and after the operation.

| Surface | Before | After the successful callback |
| --- | --- | --- |
| Retreat, workshop and course | Named details, event and retreat cards, partner offer rows and sitemap entries | Deleted names and slugs absent. Surviving sibling cards and slug feed entries remained. Courses are listed on the event calendar. |
| Class and schedule | Template on detail, studio and schedule | Template absent from all three. No generated replacement. |
| Instructor | Profile and instructor index visible. Surviving teacher listed the affected studio. | Removed teacher absent from index and profile. Other teacher remained without the stale association. |
| Studio and city | Managed studio rendered on the city page. Independent source shadowed. | Managed URL 404. Eligible independent source reappeared in the city and its profile returned 200. Suppressed profile remained 404. |
| Account | Partner selected the managed studio and displayed its schedule. | Last studio returned to offer/setup with studio creation and Solo as choices. No automatic Solo conversion or stale studio selector. Personal instructor remained. After partner-only removal a fresh account session offered Partner creation. |

The primary offer, instructor and class URLs rendered the framework's not-found UI without an application error. Several streamed responses had HTTP 200 despite that UI. Backend detail calls returned 404. No claim is made that every crawler receives a hard HTTP 404. The sitemap used its existing live fetch and dropped the deleted offer slugs even on the baseline. Its synthetic output did not expose every type as an individual entry. The national studio index and surviving profiles remained reachable.

The callback uses the existing HTTPS FRONTEND_URL, a purpose-separated HMAC using SECRET_KEY_ACCESS_TOKEN, a nonce and a 20-second validity window. Keys shorter than 32 characters and missing site configuration fail closed. Only the server-generated proof crosses the boundary. The Next handler verifies it against the configured backend and expires a fixed list of related catalogue tags. Missing proof returned 403. No path, tag or arbitrary target can be supplied. The backend verification endpoint has no invalidation side effect. A valid proof can be reused during its short validity window if disclosed. Keep headers private.

No global caching changes. With successful delivery the first tested refresh had current data. An already rendered tab can retain old content until refreshed. Delivery failure is logged and reported separately to CRM after commit. If a callback fails, ordinary list revalidation starts around 300 seconds, some profiles around 900 seconds, with configured expiry up to an hour for relevant cached reads. Stale-while-revalidate, client caches and failed upstream reads preclude a universal time guarantee. Check the API and rendered page independently. An authorized operator can reissue only the fixed cache refresh with the existing backend service after checking the site configuration. Never reconfirm the deletion. Test delivery and fan-out on the intended hosting environment before enabling removals.

### Public account follow-up

Create a synthetic legacy account with an invalid stored email and a valid neighboring account, then authenticate each by UUID in a disposable fixture. GET /me returned 500 for the malformed account and 200 for its neighbor both before and after partner-only removal. CRM list returned 200 in both states. The retained email remained unchanged and CRM could preview and remove the selected UUID. Its former session then received 401. Public UserOut inherits EmailStr. This isolated response contract can prevent the affected user from restoring the public session. Investigate separately. No registration, login, update validation or email data was relaxed or rewritten.

## External media and manual recovery

Exclusive identifiers are deduplicated. Shared assets, references introduced before confirmation, and new references found immediately before cleanup are preserved. A changed exclusive set invalidates the revision. The provider is called only after commit. Mocked success and already-absent responses completed normally. Mixed success, complete provider failure, timeout and late rollback were exercised. An interrupted browser response did not prevent the server from recording a failed file. No storage identifier is returned to the browser.

1. Establish the committed outcome by a fresh authorized read. Look in restricted backend logs around the confirmation time for `CRM media cleanup outstanding`. Group entries by `operation`, the first 16 hex characters of the confirmation revision. This works even when the browser never received a receipt. The stage distinguishes reference-check failures from provider failures.
2. On a trusted operator console use `app.crm.services.removal_media.recovery_cipher()` with the matching deployment signing key to decrypt each `encrypted_asset` value. Keep the asset values in memory. Do not copy tokens, keys, plaintext identifiers or provider responses into CRM, Linear or public logs. Retain secure log and key access for the recovery window.
3. Reconcile the original operation and storage ownership, deduplicate candidates and open a fresh database session. Call `removal_media.referenced(session, image, {})` against current authoritative data immediately before any separately authorized provider action. Skip anything referenced, ambiguous or unreadable. Check whether a timed-out request actually removed the file. An already missing file requires no further action.
4. Only an authorized operator may remove a confirmed exclusive, still-present asset individually. Record the outcome under the operation reference. Never replay the original deletion. No live recovery was performed.

There is no durable outbox for external cleanup. Loss of logs or encryption keys, a process crash between commit and recording an outcome, and a new reference racing the final check and provider call remain operational risks. Reference checks are conservative and may keep extra files. Mocked calls establish order and recovery evidence, without predicting cloud latency.

## Performance

Three runs per workload on disposable PostgreSQL 15. Times in milliseconds show median / maximum. With three observations the maximum is more informative than a percentile estimate. The transaction spans confirmation start through the commit hook. Post-commit includes mocked storage and the unconfigured callback path. SQL counts are preview / locked transaction / final reference checks. RSS is the process high-water mark including fixtures.

| Scenario | Studios / offers / occurrences / exclusive images | Preview | Confirm | Transaction | Post-commit | SQL | Peak MiB |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Standalone user | 0 / 0 / 0 / 0 | 33.9 / 90.9 | 36.6 / 222.0 | 36.5 / 221.9 | 0.1 / 0.1 | 49 / 51 / 0 | 263.7 |
| Small | 1 / 2 / 10 / 2 | 64.8 / 94.6 | 83.3 / 110.6 | 74.6 / 94.0 | 9.1 / 16.6 | 66 / 77 / 2 | 263.8 |
| Surrounded small | 1 / 2 / 10 / 2 | 96.1 / 97.6 | 140.1 / 147.2 | 104.8 / 110.8 | 35.2 / 36.4 | 66 / 77 / 2 | 301.3 |
| Medium | 3 / 18 / 540 / 18 | 184.2 / 190.1 | 536.8 / 552.7 | 208.8 / 219.6 | 328.0 / 333.2 | 64 / 75 / 18 | 301.3 |
| Large | 5 / 80 / 12,000 / 80 | 1460.6 / 1576.4 | 3105.2 / 3388.6 | 1697.6 / 1922.1 | 1415.4 / 1466.6 | 64 / 86 / 80 | 302.0 |

Each business target also held a third-party manager grant, a co-owned surviving offer and a shared photograph, with a room and instructor per studio and a schedule per template. The last three scenarios added 3,000 unrelated offers and 20,000 unrelated sent notifications. The original large medians were 3023.2 / 4998.0 / 3496.4 ms with 144 / 155 / 80 statements, 24,192 maximum parameters and 305.1 MiB peak. The corrected maximum was 1,000 bound parameters on this workload. The revision is included in both planning times. It was not profiled in isolation.

One additional production CRM run through the local FastAPI server confirmed the large graph in 3,366 ms following a 1,542 ms preview. Chromium recorded 360 animation frames and an 83 ms maximum gap. All 12,000 target occurrences disappeared and 20,000 unrelated notices survived. No preview hit the existing 30-second deadline. Smaller bridge requests with full database snapshots measured preview 85 ms median / 122 ms maximum and confirmation 103 / 169 ms. The bridge adds audit overhead. A conflicting lock returned 409 without a wait while ordinary reads remained available.

Limits remain. Plan memory grows with the graph, final provider checks scale per asset, broad text checks still scan reference sources and real provider time is additional. The 12,000-date case is the largest measured point, not an assurance for arbitrarily large removals. Lock time was bounded by measured transaction duration, without a separate lock profiler. No timeout increases.

## Final checks

| Suite | Passed | Failed | Skipped | Interpretation |
| --- | ---: | ---: | ---: | --- |
| CRM dev / production intercepted Chromium | 139 | 0 | 0 | 69 dev and 70 production. All passed in the full run. |
| CRM production → FastAPI → disposable PostgreSQL | 13 | 0 | 0 | 15 previews, 13 committed workflows, one blocked room and one interrupted submission. Database/session checks also passed. |
| Backend expanded suite | 420 | 2 | 0 | 94 warnings. Both failures also reproduced in a separate baseline run at c5248f1 with 38 passes and 2 failures. |
| New hardening subset, included above | 14 | 0 | 0 | Includes review cascade, trial, mixed media, worker claim, authorization and partial rollback. |
| Public site auth, setup and offer rows | 19 | 0 | 0 | Node test runner. |
| Public blog, SEO and Directory routing | 3 | 0 | 0 | Three script-level checks. |
| Rendered public website | 8 | 0 | 0 | Eight synthetic CRM removals checked against pages, plus a separate large browser workload. |

CRM TypeScript, Vite production build and scoped ESLint passed. Four existing unused-disable warnings in error/Clerk routes and a Vite chunk-size warning remain. Public TypeScript, production build with 103 generated pages and scoped ESLint passed. The first public lint run identified line wrapping in the new route. It was corrected before the final build. Targeted Ruff checks and git diff whitespace checks passed.

Two pre-existing backend failures remain visible. `test_serialized_payload_contains_no_money_keys` expects 200 but its instructor fixture has no access grant and receives 403. `test_schedule_organizer_cancellation_restores_trial` imports the missing private helper `_cancel_bookings_for_occurrence`. The latter test cannot attest to the current organizer cancellation path. Neither test was skipped, weakened or changed. Early harness errors included a missing renderer stub, a nested test savepoint that undid a worker claim, and a manager fixture that correctly prevented last-studio reset. The final tests mock rendering, close the preview savepoint before claim and separate the manager case from the staff-only fixture.

## Reproduction

Use the installed dependencies and a trusted, schema-only fixture without data or a duplicate public namespace. The exact local fixture and browser harness remain in `/tmp/m2final` for this review. They are temporary, outside Git, and must be retained separately to reproduce the same environment. The schema input is mandatory for these commands. The historical harness can otherwise invoke Alembic. No such fallback was run here.

```bash
cd /home/sviatobor/projects/wy-crm
export M2_BACKEND=/tmp/wy-backend-cleanup
export M2_SCHEMA=/tmp/m2final/fixture.sql M2_POSTGRES_IMAGE=postgres:15
export PLAYWRIGHT=/tmp/wy-web-m2/node_modules/@playwright/test
test -s "$M2_SCHEMA" || exit 1
export M2_ROOT="$(mktemp -d)"
cp -r src public package.json vite.config.ts tsconfig*.json index.html eslint.config.js "$M2_ROOT/"
ln -s "$PWD/node_modules" "$M2_ROOT/node_modules"
node_modules/.bin/eslint src vite.config.ts
(cd "$M2_ROOT" && export VITE_API_URL=/fixture && node_modules/.bin/tsc -b && node_modules/.bin/vite build)
node tests/m2.mjs
node tests/m2-integration.mjs
bash tests/m2-postgres.sh --benchmark
bash tests/m2-postgres.sh \
  tests/test_crm_admin_partners.py tests/test_crm_admin_reads.py tests/test_crm_directory_admin.py \
  tests/test_crm_removals.py tests/test_crm_studio_admin_source.py tests/test_notification_import_boundary.py \
  tests/test_payment_credential_boundary.py tests/test_crm_removal_safety.py tests/test_permissions.py \
  tests/test_notification_worker.py tests/test_notifications.py tests/test_partner_capabilities.py \
  tests/test_event_organizer.py tests/test_grants_api.py tests/test_instructor_roster.py \
  tests/test_credit_and_access_split.py tests/test_notification_delivery_mode.py \
  tests/test_payment_credential_vault.py tests/test_payment_provider_abstraction.py \
  tests/test_booking_confirmation_notification.py tests/test_payment_release_gate.py \
  tests/test_trial_eligibility.py tests/test_class_templates_api.py tests/test_public_schedule_api.py \
  tests/test_instructor_public_schedule_api.py tests/test_notification_renderers.py tests/test_schedule_engine.py
```

The public test uses separate terminals. Start the isolated API with `cd /tmp/m2final && bash server.sh` and wait for the nine synthetic publication successes. It creates a new network-disabled API container, a fresh empty database and a loopback proxy on 49121. Start the CRM in its isolated build directory with `node_modules/.bin/vite preview --host 127.0.0.1 --port 49123 --strictPort`. Verify only the intended local fixtures are listening before running the browser checks. The public site commands were:

```bash
cd /tmp/wy-web-m2
source /tmp/m2final/env.sh
node_modules/.bin/next build --webpack
node_modules/.bin/tsc --noEmit
node --import tsx tests/blog/article.test.tsx
node --import tsx src/lib/seo.test.ts
node --import tsx src/lib/directoryRouting.test.ts
node --import tsx --test tests/authDestination.test.ts tests/partner/offer-rows.test.tsx tests/studioSetup.test.ts
node_modules/.bin/eslint src/app/api/catalogue-refresh/route.ts src/lib/api/{eventDetailFetch,getCityDirectory,getClassTemplateDetail,getPublicStudios}.ts
bash /tmp/m2final/webcity.sh
```

Use the matching localhost bind in `webcity.sh` for the city check. The initial renderer checks ran against `web.sh` on 127.0.0.1. Both use the same production bundle on port 49122. In another terminal:

```bash
cd /tmp/m2final
node menus.cjs /wyjazdy/amberretreat /wyjazdy /wydarzenia/amberworkshop /wydarzenia /kursy/ambercourse \
 /studio/amber-test/zajecia/amberclass /studio/amber-test/grafik /studio/amber-test /instruktor/olive-test \
 /instruktorzy /studia /sitemap.xml /account/partner /account/partner/offer /studio/independent /studio/suppressed
node exercise.cjs retreat workshop course class
node menus.cjs /wyjazdy/amberretreat /wyjazdy /wydarzenia/amberworkshop /wydarzenia /kursy/ambercourse \
 /studio/amber-test/zajecia/amberclass /studio/amber-test/grafik /studio/amber-test /sitemap.xml /account/partner/offer
node exercise.cjs instructor studio
node menus.cjs /account/partner /account /studio/amber-test /instruktor/olive-test /instruktorzy /instruktor/owner-teacher
node exercise.cjs partner
node menus.cjs /account /account/partner /instruktor/owner-teacher /instruktor/river-teacher /studio/river-test
```

For the additional city fixture, identify only the API container created by this invocation of `server.sh`, named `m2-final-<pid>` on network `none`. Use its verified name as M2_TEST_API. The fixture scripts reject the wrong database or fixture state. Stop only that test container and these local servers on completion. The launcher stops its own temporary PostgreSQL.

```bash
docker exec "${M2_TEST_API:?}" python /check/addcity.py
node city.cjs /warszawa/studia /studio/cobalt-test /studio/suppressed /studia /sitemap.xml
node exercise-city.cjs studio
node city.cjs /warszawa/studia /studio/cobalt-test /studio/independent /studio/suppressed /studia /sitemap.xml
docker exec "${M2_TEST_API:?}" python /check/seedlarge.py
node exercise-large.cjs partner
```

## Remaining gates and release sequence, documentation only

* **BLOCKED** for release sign-off until the intended environment's schema, HTTPS frontend origin, verification API destination, signing-key suitability and cache propagation/recovery across serving instances are validated. No production configuration or secrets were inspected in this local-only pass. The local schema variant was tested with the optional cascade present. The variant without that column was reviewed but not executed.
* **FAIL** for the two baseline tests above and for a malformed legacy user's own public account read. They need separate follow-up. CRM reads, neighboring accounts and exact-ID operations passed.
* **NOT TESTED** for live providers, cross-region/CDN expiry, real SSO/OTP delivery, backup restoration, traffic beyond the measured graph, forced process termination during external cleanup and exhaustive combinations of pass usage, sport cards, invitation states, cancellation and concurrent writes. No production destructive smoke test is recommended.
* The callback is a post-commit best effort. A failed refresh or failed external cleanup cannot roll back a completed database operation. Resolve any lingering visibility or recovery uncertainty before permitting staff removal.

Recommended order after release approval and verification of a usable backup:

1. Release the compatible backend first. Keep removal operations on hold. Older clients can still read and edit, but legacy direct deletions get 409, including force variants. A pre-hardening client may ignore the new cache warning. Discard old previews after a version change.
2. Release the public frontend. Check authenticated cache verification and the intended shared cache behavior in an authorized controlled environment. Do not trigger a real deletion to check it.
3. Release the CRM last. Verify read-only authentication, role boundaries, Dashboard, lists, public profiles, schedule, Directory and sitemap. Monitor confirmation conflicts, unexpected 5xx responses, refresh warnings, media failures and notification state.
4. For rollback, suspend new removals first. Restore a verified compatible CRM revision, then the previous public bundle if needed. Keep backend guards wherever possible. Rolling back past them can re-enable legacy unconfirmed deletion paths, so keep those actions inaccessible. Restore only independently verified previous running revisions. No reset or schema rollback. **Application rollback cannot restore deleted database records or external media.** Recovery requires an independently approved backup or provider recovery procedure.
