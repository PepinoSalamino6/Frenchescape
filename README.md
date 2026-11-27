# Frenchescape — GitHub Pages build

This repository keeps the original Frenchescape frontend and its existing Firebase Realtime Database multiplayer connection. The optional test/admin panel is only included in this GitHub-hosted copy and is opened with `?testmenu=1`.

## Included controls

- **Noclip:** disables local wall collision for your own character.
- **Movement speed:** adjusts your own movement speed from 1× to 10×.
- **Teleport:** moves your own character to the currently observed position of another player in the same room.

The controls use the existing game state and the original player-position update path. They do not create a new backend or change the original website. Other players should receive your updated position through the existing multiplayer sync.

## Important limitations

This is a client-side modification, not a secured administrator system. The panel is hidden on the original website because that website's files are not changed; anyone who discovers the GitHub copy's `?testmenu=1` switch can open it. Teleport depends on the target player's current position being available to this client and on the existing position write being accepted. No claim is made that actions against other players are supported.

## Open the panel

Open the GitHub Pages site and add `?testmenu=1` to the URL. Example:

`https://pepinosalamino6.github.io/Frenchescape/?testmenu=1`

The original multiplayer room code and Firebase project are retained, so players on the original site and this copy can use the same rooms, provided the original Firebase project continues accepting the same client connections.
