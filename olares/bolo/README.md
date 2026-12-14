# Bolo 3D for Olares

This folder is an Olares app chart for Bolo 3D. The app is one HTML file, so the chart carries it
gzipped in a ConfigMap and serves it with nginx. No image of our own is needed.

Build the package from the repo root:

```bash
npm run olares     # writes dist/bolo-<version>.tgz
```

Install it on your Olares with `olares-cli` (signed in to your Olares):

```bash
olares-cli chart lint dist/bolo-1.1.9.tgz && olares-cli market upload dist/bolo-1.1.9.tgz && olares-cli market upgrade bolo -s upload --version 1.1.9 --watch
```

To ship a new build, bump `version` in `Chart.yaml` and `metadata.version` (and `spec.versionName`)
in `OlaresManifest.yaml` together, run `npm run olares`, upload, then
`olares-cli market upgrade bolo -s upload --version <new>`.

Without a profile, progress is saved in each browser, so a phone and a computer keep their own stars.

## Profiles

The start screen has an optional profile name. With one, Bolo's nginx also keeps the progress in the
app's data folder on the Olares (`permission.appData`, mounted at `/data`), one small JSON file per
profile under `/data/profiles/`, named by a SHA-256 of the name. Typing the same name in another browser
loads that progress. The app is private to your Olares account, and anyone who can open it and knows a
profile name can open that profile. If the data folder isn't writable, the start screen says profiles
are off and progress stays in the browser.

The manifest uses `apiVersion: 'v3'` (manifest 0.12.0), which Olares 1.12.6 and later require for uploaded
apps. Resources sit under `spec.accelerator` with `mode: cpu`.

## Playground

Pets on different devices meet at the playground through a small helper, `play.js`, that runs next to
nginx in the same pod. It's plain Node with no packages, uses the official `node:22-alpine` image,
listens only on `127.0.0.1:8090`, and nginx passes `/play/` on to it (GET and POST only, 8 KB bodies).
It keeps who is at the playground (at most 8 pets, gone after 6 seconds without a check-in) and the
shared sandpit (at most 60 pieces) in memory, so a restart empties it. Each device sends only its
pet's name, kind, colour and where it stands, under a random id kept in that browser. Set
`play.enabled: false` in `values.yaml` to leave the helper out; the playground then works for one child.

## Read-aloud with Kokoro

On Olares, Bolo reads aloud with the Kokoro speech server on the same box instead of the browser's voice.
The child's browser can't reach Kokoro's internal entrance, so it posts to `/tts` on Bolo's own nginx,
which passes the request on (without the browser's cookies). Set `tts.host` in `values.yaml` to your
Kokoro entrance, or leave it empty to use only the browser's voice. If a clip fails or takes more than
4 seconds, the browser's voice reads that line; a slow clip is still kept for next time.
