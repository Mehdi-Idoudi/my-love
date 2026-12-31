# Everafter

A private two-player 3D date game built with Next.js, React Three Fiber, Three.js and a separately running Colyseus WebSocket server.

## Run locally

Use Node.js 20.9 or newer and npm.

```powershell
npm ci
Copy-Item .env.example .env.local
npm run server:dev
```

In a second terminal:

```powershell
npm run dev
```

Open http://localhost:3000 for Ioana’s letter or http://localhost:3000/mehdi for Mehdi’s. Each selects **Continue to our game** to open the same private room. If Mehdi arrives first, he can enter and explore on his own while Ioana’s seat stays open. If Ioana arrives first, her Join button enables when Mehdi connects. The waiting screen shows both connection states.

Open **Chat** in the game or press Enter to write a room message. Both partners see the shared conversation and a brief speech bubble above the sender’s character.

The **Music** controls play the MP3s in `public/music/`. Play, pause, previous, next and track changes are shared by both players. Tracks advance to the next song when they finish. Phones may require a tap before sound starts.

The two URLs select identities and characters. They do not authenticate a person’s identity. Add account authentication if the deployment must prevent someone else from using either URL.

For a phone on the same Wi-Fi, open the computer's LAN address on port 3000. The default game endpoint uses that same hostname on port 2567. Both ports must be reachable from the phone. For separate networks, deploy the web app and game service to publicly reachable endpoints.

## Configuration and deployment

Set `NEXT_PUBLIC_GAME_SERVER_URL` to the browser-reachable Colyseus endpoint, for example `wss://game.example.com`. If omitted, the client uses the website hostname and port 2567, choosing ws or wss from the page protocol. Next.js embeds public environment variables at build time, so set the value before building the website.

The game server accepts `PORT` (used by hosting services) or `GAME_PORT` and defaults to 2567. It exposes `/health` for deployment health checks. Run one instance initially because rooms and their short codes live in process memory. Restarting it ends existing rooms. Multiple instances require shared matchmaking and room-code coordination.

```powershell
npm ci
npm run server:build
npm run build
npm run server:start
```

In another process:

```powershell
npm run start
```

Push the repository to GitHub to run the checks in `.github/workflows/verify.yml`. Import that repository into Vercel for the Next.js website. Set `NEXT_PUBLIC_GAME_SERVER_URL` in the Vercel project's Production, Preview and Development environments before building. Use the secure WebSocket URL for the game host, such as `wss://everafter-game.example.com`, then redeploy.

Host the persistent Colyseus server separately from the Vercel website. `render.yaml` and `Dockerfile.server` configure a single Render web service with a health check. Set `NEXT_PUBLIC_GAME_SERVER_URL` in Vercel to its public HTTPS hostname with `wss://`. Vercel also supports function WebSockets, but this game server uses a long-running Node process with in-memory room state, so keep it on a persistent WebSocket host. The project is configured for one server instance.

## Controls

Desktop uses WASD or arrows, Shift to run, E to interact, drag to look and the wheel to zoom. Touch uses the left joystick, right-side run toggle and contextual interaction button. Drag the scene to look. Open Controls for camera sensitivity and recentering. Approach a bench to sit or a nearby partner to hug. Characters lets each player customize their own appearance and play animations. Both characters start with fair skin tones.

Open **Together** near your partner to request a hug, hand holding, kiss, synchronized dance, shared bench seating, wave, flowers or selfie. The recipient can accept or decline. Either player can cancel an active interaction. Sit together requires both players to be in front of the same bench. Selfies are captured locally at the shared countdown midpoint and can be saved with **Save photo**.

### Café Bellune

Walk north from the square to the café with the open doorway. Approach a chair and open **Café Bellune** to sit. Once seated, invite your partner to the opposite chair when they are nearby. They can accept or decline. Either player can order a dish and drink for the table, take a bite once served, clear the table or stand up. Moving also stands you up when the aisle is clear.

The room server validates chair access, occupancy, invitations and orders. Meals take three seconds to serve, and both clients receive the same order state. Unoccupied tables clear automatically after 30 seconds. The interior is loaded on approach and uses instanced geometry.

## Multiplayer architecture

- `server/room.ts` owns membership, readiness, spawn positions, inputs, collision, interactions and room cleanup. Colyseus assigns session IDs and limits each room to two clients. A disconnected seat is reserved for 30 seconds for reconnection.
- `server/state.ts` defines the synchronized schema. The server simulates and publishes at 20 Hz. Client input contains direction, run state and a sequence number. The server applies movement limits and world collision.
- `src/lib/networking/session.ts` manages room creation, joining, reconnection and connection status. Reconnection tokens are stored per browser tab in session storage. Identity is a room session, with no account system.
- `src/lib/networking/game-link.ts` predicts local movement in fixed steps, reconciles against acknowledged inputs, and interpolates remote snapshots with a 100 ms delay. The map shows the other player's position in teal.
- `src/lib/city/runtime.ts` and `world.ts` share movement and collision logic between the server and browser. No database is needed for these ephemeral rooms.

The authoritative couple state machine lives in `server/couple-machine.ts`. It coordinates requests, consent, collision-checked anchor alignment, playback and release. `src/lib/city/couple.ts` defines layouts and timings. The character renderer samples the shared timeline and applies role-specific skeletal poses and hand props.

## Checks

```powershell
npm run check
npm run test:city
npm run test:characters
npm run test:multiplayer
npm run test:couples
npm run test:restaurant
npm run server:build
npm run build
npm run test:browser
```

The multiplayer integration test starts its own server and checks two clients, room capacity, movement, animation and reconnection. The browser test starts the production website on port 3011 and game server on 2567. It uses separate desktop and Pixel 7-emulated browser contexts to test room creation, joining, movement replication, touch input and reload reconnection. Build the website first. Install a Playwright Chromium browser with `npx playwright install chromium` if no installed Edge or Brave is available. Set `BROWSER_EXECUTABLE_PATH` to use another Chromium executable.

The couple test runs each interaction in order with two independent Colyseus clients, checking consent, alignment, shared timing and cancellation. Set `PAIR_KIND` to a kind such as `kiss` to run just that interaction.

The restaurant integration test walks two independent clients into the café and checks seating, invitation consent, ordering, eating and standing. After building, set `START_PREVIEW=1` and run `node scripts/test-restaurant-visual.mjs` to check browser navigation and dining with a temporary website and game server. Alternatively, use running servers and set `WEB_URL` to the website address. Set `RESTAURANT_SCREENSHOT` to save a screenshot.

## City and assets

The city is defined in `src/lib/city/world.ts`. The renderer uses instanced geometry, a compressed storefront atlas, adaptive pixel density and inexpensive lighting. Edit `src/lib/city/sign-labels.json` and run `npm run city:atlas` to regenerate the atlas.

Original rigged GLBs live in `public/characters/`. Run `npm run characters:build` to regenerate them. Replacement GLBs should use a ground-level origin, meters, +Z forward and in-place clips named Idle, Walk, Run, TurnLeft, TurnRight, Wave, Sit, Hug and Dance. For customization, name meshes `Hair_Base`, `Hair_Crop`, `Hair_Sweep`, `Hair_Long`, `Outfit_Base`, `Outfit_Coat` and `Outfit_Jacket`. Editable materials are named Hair, Outfit, Accent and Skin.

Mobile browser emulation covers touch behavior. Physical iOS and Android devices still need performance and connectivity testing.
# Love-letter entrance

The homepage `/` opens Ioana’s letter from Mehdi. Visit `/mehdi` for Mehdi’s letter from Ioana. Both use an animated rose envelope and a handwritten reveal. Select Show full letter to skip the typing animation. The supplied video’s audio plays softly on these pages and in the room waiting screen, then stops when the game opens. The player can tap the discreet audio control if the browser blocks autoplay.

Edit the paragraphs and hidden messages in `src/components/gift/letters.ts`. The visual styling lives in `src/components/gift/love-letter.module.css`.

After `npm run build`, run `npm run test:gift` to check both routes in mobile and desktop browser contexts.


