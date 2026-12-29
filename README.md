# LIL DVRKNESS // THE VOID — FPS Prototype — Visual Pass 2

A browser-based, single-player first-person survival shooter prototype built with HTML, CSS, JavaScript and Three.js.

## Play locally

**Quickest option (recommended):**
1. Download and extract this project.
2. Open the folder in Visual Studio Code.
3. Install the **Live Server** extension.
4. Right-click `index.html` and choose **Open with Live Server**.
5. Click **ENTER THE VOID** and allow mouse pointer lock.

You can also use any local static web server. Avoid opening `index.html` directly with `file://`, because browser ES modules may be blocked.

## Controls

- W / A / S / D — move
- Mouse — look / aim
- Left mouse button — fire
- R — reload
- Shift — sprint
- Esc — pause / release mouse

## Publish with GitHub Pages

1. Sign in at https://github.com/ (create a free account if needed).
2. Click **New repository**.
3. Name it `lil-dvrkness-fps`.
4. Choose **Public** and create the repository.
5. Upload the contents of this folder (not the outer folder itself) to the repository's root. `index.html` must be at the top level.
6. Open the repository's **Settings** → **Pages**.
7. Under **Build and deployment**, choose **Deploy from a branch**.
8. Choose branch **main** and folder **/(root)**, then click **Save**.
9. Wait for GitHub Pages to publish. Your game URL will look like:
   `https://YOUR-USERNAME.github.io/lil-dvrkness-fps/`

Every time you upload a newer version to the `main` branch, GitHub Pages will publish the update.

## Notes

- Three.js is loaded from jsDelivr using an import map. The first load needs an internet connection.
- GitHub Pages hosts static files. This prototype does not need Python or a backend.
- This is an early gameplay prototype: placeholder procedural geometry, simple enemy pursuit, basic hitscan shooting, health, ammo, reload, waves and pause/restart. Visual Pass 2 adds a fractured void arena, broken ritual rings, a central rift, floating arches and a taller shadow-wraith enemy with four-point violet eyes. Version 3 adds animated wraith motion, drifting wisps, violet hit/death bursts, and weapon recoil/reload motion.
- The game is designed for desktop keyboard and mouse.
- If the game appears blank, check that the browser is online and open Developer Tools → Console for errors.


## Version 4 — The Hunt
- Redesigned procedural shadow wraith with elongated shroud, tendrils, claws and violet star eyes.
- Wraith stalk / telegraph / lunge / recovery combat behavior.
- Detailed procedural violet-core hand cannon with recoil and movement sway.
- Browser-native synthesized ambient drone and combat sound effects (no external audio files).
- Violet banishment particle bursts.
