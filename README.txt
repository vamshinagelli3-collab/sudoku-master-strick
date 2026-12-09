SUDOKU MASTER STRICK — STAGE 9
Progressive Web App (PWA) edition
=================================

WHAT STAGE 9 ADDS
- PWA manifest: manifest.webmanifest
- Service worker: service-worker.js
- Browser install/update handling: pwa.js
- App icons: icons/icon-192.png and icons/icon-512.png
- Install button when the browser says installation is available
- Standalone app display on supported Android browsers
- Offline app-shell caching after the first successful online load
- Update notice when a newer service worker is waiting

EXISTING GAME FEATURES
Stage 8 game files were used as the starting point. The Sudoku game code and its
LocalStorage key names have not been intentionally changed:
- Game save: sudokuMasterStrick_stage8
- Level progress: sudokuMasterStrick_levelProgress_v1
- Daily streak: sudokuMasterStrick_dailyStreak_v1
- Statistics: sudokuMasterStrick_statistics_v1
- Theme: sudokuMasterStrick_theme

FILES
- index.html
- style.css
- script.js
- pwa.js
- manifest.webmanifest
- service-worker.js
- icons/icon-192.png
- icons/icon-512.png
- README.txt

WINDOWS + VISUAL STUDIO CODE
1. Right-click Sudoku_Master_strick_Stage9.zip and choose Extract All.
2. Open Visual Studio Code.
3. Select File > Open Folder.
4. Select the extracted Sudoku_Master_strick_Stage9 folder.
5. If Live Server is not installed: open Extensions (the four-square icon),
   search for "Live Server" by Ritwick Dey, and install it.
6. Open index.html.
7. Right-click inside index.html and select "Open with Live Server".
8. Your browser should open a localhost address, usually similar to:
   http://127.0.0.1:5500/

WHY NOT OPEN index.html DIRECTLY?
A PWA service worker needs a secure origin. Browsers treat localhost as secure
for development. A file opened as file:///... is not a website origin, so service
worker registration and PWA installation will not work correctly. Use localhost
or a public HTTPS website.

INSTALL ON ANDROID (CHROME)
1. Host the project on an HTTPS website (see hosting below).
2. Open the website in Google Chrome on your Android phone.
3. Wait for the page to finish loading while online.
4. If the "Install Sudoku Master strick" button appears, tap it and confirm.
5. If the button does not appear, open Chrome's three-dot menu and look for
   "Install app" or "Add to Home screen". The exact wording depends on Chrome.
6. Open the new Sudoku Master icon from your home screen. It should open in
   its own app-style window without the normal browser address bar.

FREE HTTPS HOSTING OPTION A — GITHUB PAGES
1. Sign in to GitHub and create a new public repository, for example:
   sudoku-master-strick.
2. Upload the CONTENTS of this Stage 9 folder to the repository's main branch.
   Keep index.html in the repository's top/root folder.
3. Open the repository's Settings.
4. Open Pages.
5. Under Build and deployment, choose "Deploy from a branch".
6. Choose branch "main" and folder "/ (root)", then Save.
7. Wait for GitHub Pages to publish the site.
8. Open the HTTPS website URL shown in the Pages section.

FREE HTTPS HOSTING OPTION B — NETLIFY
1. Sign in to Netlify.
2. Choose Add new site / Deploy manually (wording may change).
3. Drag the extracted Sudoku_Master_strick_Stage9 folder into the upload area.
4. Wait for deployment and open the HTTPS URL Netlify provides.
5. Keep all files and the icons folder together.

OFFLINE TEST
1. Open the deployed HTTPS website while the phone/computer is online.
2. Wait for it to finish loading. The service worker installs and caches the app files.
3. Reload the page once while still online.
4. Turn on Airplane mode, or disconnect Wi-Fi and mobile data.
5. Open the installed app again, or reload the site.
6. The app shell (HTML, CSS, JavaScript and icons) should still open.
7. Start or resume a Sudoku game and check that the existing local save is present.
   A puzzle generator may take time, especially for 16×16 boards.

IMPORTANT DATA NOTE
LocalStorage is kept by the browser for each website origin. The Stage 8 and Stage 9
key names are preserved. If you continue using the same browser, same device,
same browser profile, and same origin (for example the same localhost address),
existing saved data should remain available.

However, localhost, GitHub Pages, Netlify and file:// are different origins.
Browsers do not automatically copy LocalStorage data from one origin to another.
If Stage 8 data exists only under a different origin, it will not automatically
appear on the new hosted website. The old data is not intentionally deleted.

TESTING STATUS
Automated checks should include JavaScript syntax, service-worker syntax,
manifest JSON validity, icon dimensions and ZIP contents.

A full interactive browser test and a real Android installation must be performed
on your own browser/device. Do not treat the automated checks as proof that every
game feature or every Android browser has been tested.

TROUBLESHOOTING
- PWA install unavailable: use HTTPS (or localhost for development), visit once
  online, and check Chrome's menu for Install app / Add to Home screen.
- Offline page missing: reconnect, open the site, wait for caching, reload once,
  then retry offline.
- Old version remains: open the app online and wait for the update notice.
  Tap UPDATE APP when it appears.
- Saved progress missing after hosting: check whether Stage 8 and Stage 9 were
  opened from the same exact origin and browser profile.
