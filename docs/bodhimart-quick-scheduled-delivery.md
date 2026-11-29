# BodhiMart quick and scheduled delivery

## Live contracts and release boundaries

Supabase remains authoritative for buyers, sellers, orders, dispatch and assigned partners. FlutterFlow is a companion client. Keep COD and pickup on the existing checkout contract. Enable UPI, card and wallet only after provider, reconciliation and refund verification. Preserve existing standard and pickup orders.

The first tracking release adds foreground partner GPS sharing and decline-offer support. An assigned, active DELIVERY partner can share once a matching order is DISPATCHED. Its authenticated buyer can open a fresh point in Google Maps. The state stores the latest point only, refreshes every 15 seconds in the visible buyer page, stops showing points after 90 seconds and clears the point when the order leaves dispatch. There is no route ETA or background service in this release.

## Seller setup and buyer promises

| Setting | Contract |
| --- | --- |
| Quick | Seller enables per listing, selects 15/30/60/90/120 minutes and enters the fee in paise. This is a capability. Require stocked items, eligible PIN or polygon, open hours, available partner and route estimate before quoting. |
| Same day | Seller opts in. Quote a local time slot with a cutoff and capacity. Use Asia/Kolkata for current pilots. |
| Scheduled | Seller opts in with lead time, future dates and slots. Offer tomorrow or custom date within service zone and capacity. |
| Mixed carts | Quote each fulfilment group. If a group cannot meet a mode, disable it and explain why. Let buyer pick a slower common mode or explicitly split groups. Show all charges before confirming. |

Product page: “Check delivery for your PIN” → show currently quoteable modes with charges and window. Checkout: address → eligible delivery options → payment → order confirmation. Revalidate price, stock, zone, time window and capacity under a transaction. Reserve capacity once per idempotency key. Snapshot mode, quote version, promised window, charge, currency, zone and fulfilment group onto the order. Release reservations on timeout or cancellation. No silent switch to another mode.

Admin sets zone radius/PINs, service hours, cutoff, slot capacity, partner cap and charge rules. Start with one approved zone and finite slots. Fee = base + distance/weight factor + disclosed surge when enabled. Never recalculate an already placed order. Dynamic pricing requires tracking buyer-visible quote and rule-version history.

## Dispatch, tracking, proof and earnings

Order progression: Placed → Confirmed → Preparing → Ready → Assigned → Picked up / Dispatched → Delivered. Failed attempt, returned and cancelled are explicit states. Preserve existing database state contract and use a presentation mapping for labels. Multi-seller orders complete only after all active packages finish. Existing first valid acceptance is the arbiter. Declines are scoped to the offered partner.

Partner screens: availability and offers; assignment detail; seller and buyer navigation; arrival; OTP and proof; failed attempt; earnings. Only assigned partners receive limited contact details for current assignments. Proxy numbers if configured. After buyer consent, geocode delivery to a verified point. Google Routes computes travel ETA and route in the backend with a restricted key. Show uncertainty and last update. For mobile background streaming, request separate permission, use foreground notification and cease tracking on logout, stop, reassign or completion. Use private order channels and server-authorised latest-location reads. Never accept coordinates, ETA or verification as evidence from the buyer client.

OTP delivery: generate a cryptographically random code server-side, bind to one assignment, store a hash with expiry and bounded attempts, invalidate on resend or reassign. Reveal only to the verified buyer via private order view or approved notification. Partner sends OTP to a server RPC that verifies current assignment, state and expiry under lock and atomically marks delivery. No OTP in logs or URLs.

Photo proof: private bucket, signed upload restricted to that assignment, verify bytes and size, strip GPS metadata, avoid faces where feasible, time-limited viewer URLs for authorised parties. Apply retention schedule. Proof URL access expires independently of app login. Failed deliveries record cause, safe retry window, and escalation.

Cluster pilot: filter orders by village and promised slot; use weights, destinations, route duration and vehicle capacity; leave separate orders separate in the database. Offer suggested batch to dispatcher; reserve assigned orders once. Never mix quick orders if they miss promised windows. Earnings ledger records base, distance, surge, adjustment and settlement by completed assignment, with reviewable operator decisions.

## Event and notification flow

Use an outbox written in the transaction that changes order/offer state. Persist event id, audience, delivery channel, retry state and idempotency key. Worker sends Firebase Cloud Messaging from trusted server after validating token ownership. Buyers: confirmation, dispatch, arrival, delivery and exceptions. Sellers: new order, cancellation, partner assignment. Partners: offer, assignment, expiry, cancellation. Deep links require reauthentication if needed.

WhatsApp: opt in and approve templates before enabling confirmation, authenticated tracking deep link and delivered notifications. Keep OTP and private addresses out of public tracking links. Hindi voice: opt-in device text-to-speech after opening an event. Copy: “आपका ऑर्डर भेज दिया गया है” and “आपका ऑर्डर पहुँच गया है।” Respect quiet mode, provide text and never speak addresses or verification codes.

## FlutterFlow and Firebase

| Surface | Screens and actions |
| --- | --- |
| Buyer | Product → address → quote → confirm → order timeline → tracking map → review proof. Read authenticated snapshots and poll or subscribe to private channels. |
| Seller | Add/edit → delivery policy → order queue → ready for dispatch → visibility into package status. Write through authorised marketplace APIs. |
| Partner | Offers, assignments, pickup/drop navigation, share GPS, verify OTP, upload proof, exceptions, earnings. Native permissions with stop and retry controls. |
| Admin | Orders by state/zone, slots, partner availability, dispatch groups, fee versions, failures, earnings and aggregate heatmaps. |
| Custom functions/actions | Format INR/IST, quote expiry countdown, last-fix age, safe map links; async quote, reserve/confirm, accept/decline, stream, verify OTP and signed proof upload. |

Firestore can project public `products/{id}` delivery capability and authorised `orders/{id}` tracking summaries only after a secure identity bridge is approved. Optional `partners/{uid}` stores private preferences, `deviceTokens/{uid}/tokens/{id}` belongs to its user, `zones/{id}` shows public service coverage, and `deliveryBatches/{id}` and `earnings/{uid}/entries/{id}` are role-scoped. Keep assignment and fee writes in Supabase, device tokens private, and restrict order/partner access by server-confirmed ownership. Never expose exact GPS, buyer address, dispatch data or OTP in public Firestore records.

## Implementation and acceptance order

1. Tracking/decline: verify buyer-only and partner-only reads/writes, no guest access, stale points unavailable, cleanup when status changes. Pilot with approved staff and partner identities.
2. Slot and quick checkout: introduce seller policies and a zone configuration screen. Build concurrent capacity tests and quote reconciliation. Pilot same-day, then scheduled, then 120/90/60/30/15-minute bands as actual delivery performance permits.
3. OTP and proof: test retries, expiry, wrong OTP, reassignment, dupe completion and proof privacy. Gate mobile delivery completion on validated provider integration.
4. Routes/ETA and messages: verify routing credentials and locale copy, FCM token state, opt-in WhatsApp, voice controls, and flaky device networks.
5. Admin and economics: SLA on-time, failures, cost per stop, partner active time, delivery revenues vs earnings, and heatmaps aggregated to safe zones. Roll back availability toggles if quote accuracy, cancellation rate or capacity limits regress.
