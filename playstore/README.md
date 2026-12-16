# DailyHustle on Google Play

The Play Store app is the worker web app wrapped as a Trusted Web Activity
(TWA): the same app, full screen, with its own icon, alerts and updates
straight from the website. No separate Android code to maintain.

## Before you start
- The worker app is live on its final https address (this kit assumes
  `app.dailyhustle.fun`; change `host` and the URLs in `twa-manifest.json` if different).
- A Google Play developer account in the company name (Dohperm Degree Digital Ltd).
- The Terms of Service and Privacy Notice are published; Play needs the privacy link:
  `https://app.dailyhustle.fun/legal/privacy`.

## Build (on a developer's computer, about 30 minutes)
1. Install Node 22 and run `npm i -g @bubblewrap/cli`.
2. In this folder: `bubblewrap init --manifest=https://app.dailyhustle.fun/manifest.webmanifest`
   and accept the values from `twa-manifest.json` (package `fun.dailyhustle.app`).
   Bubblewrap downloads the Android tools and creates a signing key: store
   `android.keystore` and its passwords in the company password manager. Never commit it.
3. `bubblewrap build` produces `app-release-bundle.aab`.

## Publish
1. Play Console → Create app → DailyHustle, Free, App.
2. Turn on Play App Signing. Copy the **App signing key SHA-256** from
   Setup → App integrity.
3. Put it into `assetlinks.template.json`, save it as
   `public/.well-known/assetlinks.json` in the worker app and deploy. Check
   `https://app.dailyhustle.fun/.well-known/assetlinks.json` loads. Without this the app
   shows a browser bar at the top.
4. Upload the `.aab` to Internal testing first; install it on two phones.
5. Fill in the store listing from `listing.md`, the Data safety form from
   `data-safety.md`, and upload `app-icon-512.png`, `feature-graphic-1024x500.png`
   and the five images in `screenshots/` (1080 × 1920).
6. Content rating questionnaire: no violence, no gambling, user-generated content:
   yes (task proof is seen by employers and staff).
7. Target audience: 18 and over. DailyHustle pays money, so workers must be adults.
8. Promote to Production when internal testing passes.

## Updates
Website changes reach the app at once. Only rebuild the `.aab` (raise
`appVersionCode`) when the icon, name, colours or shortcuts change.

## Google Play policy risk (read this)
Google Play doesn't allow apps that pay people for fake or incentivised
engagement on other apps or sites: paid follows, likes, reviews, installs or
streams. Listing DailyHustle with those tasks visible risks rejection or
removal. Before submitting, either hide those campaign types from the Play
app (Platform builder can pause them) or launch on Play with surveys, app
testing, data and research tasks, and content work only. Describe exactly
that in the listing.
