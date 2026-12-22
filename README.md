# Nostr Meet

Video meetings in the browser with no accounts and no backend. Nostr relays connect people; audio and video go directly between browsers over WebRTC.

**Live:** https://nostr-meet.vercel.app

## Features

- Lobby with camera and microphone preview
- Video, audio, screen sharing and device switching
- Encrypted chat, emoji reactions, raise hand, people list
- Click a tile to pin it, double-click for picture-in-picture
- Live captions (Chrome and Edge) in Hinglish, English or Hindi
- Local recording, downloaded to your device
- Shortcuts: `Ctrl/Cmd+D` microphone, `Ctrl/Cmd+E` camera

## Run locally

No build step. Serve the folder over `localhost` (camera access needs `localhost` or HTTPS):

```sh
npm run dev
```

## Deploy

```sh
vercel --prod
```

## How it works

1. The room secret is in the URL fragment (`/#…`), which browsers don't send to the web server.
2. The secret derives a room ID (used as the Nostr `t` tag) and an AES-GCM key.
3. Each tab makes a throwaway Nostr key and publishes encrypted ephemeral events (kind `25050`): presence, offers, answers, chat, reactions and captions.
4. Every pair of participants opens a direct WebRTC connection.

## Project structure

```
index.html              markup
assets/favicon.svg
src/
  main.js               app wiring and controls
  signaling.js          encrypted messaging over Nostr
  peers.js              WebRTC mesh
  media.js              camera, mic and screen
  ui.js                 tiles, icons, overlays
  config.js             relays, ICE servers, timings
  styles.css
  features/
    captions.js
    romanize.js
    recorder.js
```

## Limitations

- **No TURN server.** Some strict or mobile networks can't connect. Add one in `src/config.js`.
- **Mesh topology.** Best with up to about 6 people.
- **Anyone with the link can join.** There are no host controls or waiting room.
- Relays can't read messages, but can see metadata such as your IP and timing. Participants can see each other's IP addresses.
- Captions use the browser's speech service, which may send audio to the browser vendor.
- Dependencies (`nostr-tools`) load from `esm.sh` at runtime.

## License

[MIT](LICENSE)
