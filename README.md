# Brick Coaster

A touch-first, 3D brick rollercoaster playground. Build a colorful track, pick a little car, and see whether your next big idea flies or flops. No accounts, ads, lives, or in-app purchases.

## Play

- Choose one of eight track pieces and six colors, then tap **Snap it on** or the glowing **+** on the table. Pieces connect to the end of your track, up to 80 pieces.
- Build straights, left/right turns, climbs, dives, boosters and **real gaps**. Put a climb before a gap and enough straight track after it to land. Too little speed, a hard landing, or a missed landing can crash the car.
- Pick **Comet**, **Lightning**, **Bigfoot**, or **Moon buggy**. Cars have different speeds, landing tolerance, and airtime. Experiment with launch power.
- Tap **Let's ride!** Watch the whole track or follow the car. Pause or return to building whenever you like. A crash never erases your creation.
- Three ready-to-ride starter tracks and a blank table are included. Undo/redo also works after clearing or changing starter tracks.
- Drag to orbit, pinch/scroll to zoom, two-finger drag/right-drag to pan. The target button fits the track.
- Keyboard: **Enter** adds, **Space** starts/stops, **Ctrl/Cmd+Z** undoes, **Ctrl/Cmd+Shift+Z** redoes, **Escape/P** pauses.

Builds, car choice, and launch power save automatically in this browser on this device. Clearing browser data removes them; builds do not sync between devices. Storage failures are displayed. Sound is optional and starts only after tapping its button. Rides pause when the tab is hidden.

## Run locally

Requires Node.js 22.12+ (or 20.19+).

```sh
npm ci
npm run dev
```

Open the address printed by Vite. For an iPad on the same Wi-Fi, use your computer's LAN IP and that port, allowing the port through your firewall. WebGL 2 and a modern browser are required. On an iPad, use a current iPadOS Safari; landscape and portrait layouts are supported. Add the published page to the Home Screen for easy access.

```sh
npm test
npx playwright install --with-deps chromium webkit
npm run test:browser
npm run build
npm run preview
```

Browser tests exercise desktop Chromium and a touch-enabled iPad profile in WebKit. An emulator is not a substitute for checking performance on the actual iPad, especially on older hardware.

## Publish on GitHub Pages

1. Push this project to a **public GitHub repository**. Keep the lockfile.
2. In the repository's **Settings → Pages → Build and deployment**, choose **GitHub Actions** as the source.
3. Push to `master` or `main`, or run **Publish playground** in the Actions tab. If your default branch has another name, update `.github/workflows/pages.yml`.
4. Open the published URL shown by the deployment. Send that URL to the iPad.

The workflow runs physics tests, Chromium/WebKit browser tests, and a production build, then uploads and deploys `dist/`. Relative asset paths support project Pages URLs, not just root domains. No backend, API keys, runtime CDNs, external fonts, or downloaded game assets are needed.

## How it works

- `src/physics.js`: sampled, snap-connected 3D track geometry and fixed-step gravity/flight/landing simulation. Cars follow solid track, but gaps use ballistic motion and must reconnect with a valid landing surface.
- `src/world.js`: procedural Three.js bricks, rails, supports, cars, landscaping and camera. Shared geometry, instanced studs, capped pixel ratio, and a bounded piece count keep rendering predictable.
- `src/main.js`: builder, undo history, local saves, dialogs, sound and the 120 Hz fixed-step loop.
- `src/style.css`: responsive tablet, desktop and narrow-screen layouts.

This is a playful construction toy, not an engineering simulator: solid rails guide the car through curves, while speed, climbs, gaps and landings determine the ride's outcome. The scenery is decorative. This version does not have free-positioned individual bricks, vertical loops, or collisions with the decorative trees and house.

An independent brick-inspired game. Not affiliated with or endorsed by the LEGO Group or Mattel. All game art is generated from code; Three.js is distributed under its MIT license.
