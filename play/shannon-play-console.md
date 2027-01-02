# Play Console steps for Shannon

Do not merge the GitHub PR until you are ready. These steps are yours in Play Console.

1. Create a new app in the BigShiftEnergy Play Console account. Do not reuse the HP Staffing listing.
2. Set the package name to `app.bigshiftenergy.bse`.
3. Store the BSE upload keystore and passwords in a password manager. They are not in git. This build generated a new BSE upload key:
   - Keystore: `/home/ubuntu/bse-play-signing/bse-upload.keystore` and `/opt/cursor/artifacts/bse-upload.keystore`
   - Password file: `/home/ubuntu/bse-play-signing/upload-keystore-password.txt` and `/opt/cursor/artifacts/bse-upload-keystore-password.txt`
   - Alias: `bse-upload`
   - Upload certificate SHA-256: `ED:28:21:95:74:3C:10:35:90:91:55:9C:04:1F:1C:49:B9:7B:B5:19:05:C6:77:1D:39:78:BD:77:16:D4:D3:26`
   Download those artifact files, put them in a password manager, and do not lose them. Play App Signing will add a second fingerprint after the first upload.
4. Upload the signed AAB to Internal testing first.
5. Open Play Console → App integrity → App signing and copy the **App signing key certificate** SHA-256 and the **Upload key certificate** SHA-256.
6. Replace the two placeholders in `public/.well-known/assetlinks.json` with those fingerprints, then deploy the website.
7. Confirm https://bigshiftenergy.app/.well-known/assetlinks.json returns JSON, not the marketing page.
8. Complete the store listing with `play/listing.md`, `play/icon-512.png`, `play/feature-graphic-1024x500.png`, and `play/screenshots/`.
9. Complete Data safety using the answers in `play/listing.md`. No resident health information is collected.
10. Complete the content rating questionnaire using the summary in `play/listing.md`.
11. Add a privacy policy URL: https://bigshiftenergy.app/privacy
12. Add at least one tester on the internal testing track, install the app, and confirm it opens `/app` or `/login` with no pricing or checkout.
13. After Digital Asset Links verify, promote from testing to production when you are ready.

The website keeps pricing, onboarding, and Stripe checkout. The Android app hides those purchase paths.
