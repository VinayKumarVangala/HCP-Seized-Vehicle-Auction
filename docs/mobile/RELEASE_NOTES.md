SVAMS Field 0.1.1, pilot build of the field app.

**New in 0.1.1**
- Screenshots and screen recording are blocked only on screens with owner details or evidence (vehicle page, registration, photos and scans, notice service, TGPAU, inspection card, camera). Task lists, search, Outbox and Me can be captured. 0.1.0 blocked the whole app.
- Installs over 0.1.0; sign-in and unsent work are kept.

**About the app**

It talks to the existing SVAMS API. The server still checks every permission, scope and stage.

**What it does**
- Sign in with your SVAMS account, change a temporary password, unlock with fingerprint, face or phone PIN.
- SHO:
  - register a vehicle with guided photos (front, rear, chassis, odometer) and a scanned seizure memo;
  - check for duplicates;
  - add photos or documents to a vehicle;
  - record notice service with an acknowledgement photo;
  - record the TGPAU result with the scanned result.
- Auction Inspector: open an assigned batch and work through it vehicle by vehicle ("yard run"); record the chassis match, Scrap or Roadworthy, and scan the certificate. A vehicle already classified opens in certificate mode, so a missing certificate can be added even after it has moved to the auction stage.
- Police Admin, Auction Incharge and Auction Admin: My Tasks shows the work waiting on the web app and the open auction events.
- Every field role:
  - find a vehicle and see its status, photos and history;
  - record a court hold, where the role may (online only).
- Outbox: work done offline is kept on the phone, encrypted, and sent when the connection returns. Each item shows Waiting, Sending, Accepted (with the collection number) or Needs attention (with the server's reason).

**Server address**
Under **Server settings** on the sign-in screen, paste the address you are given, for example the `….trycloudflare.com` address from `quick-tunnel.bat`. The app adds `https://` and `/api`; **Test connection** checks it and saves it. A quick-tunnel address changes each time the tunnel restarts.

**Before field use**
- The server must be on HTTPS. This build allows plain HTTP so the pilot can reach a local server.
- Device enrolment, refresh tokens and remote wipe need server work that is not in this release (see `docs/mobile/REVIEW.md`).
- Auction Incharge and Admin field tasks, Telugu, QR tags and custody movements come later.

**Install**
1. Download `svams-field-0.1.1.apk` below on the phone.
2. Allow installing apps from the browser or file manager when Android asks.
3. Open the downloaded file.

The app needs Android 7 or later; document scanning needs Google Play services.
