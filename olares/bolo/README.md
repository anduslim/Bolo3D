# Bolo 3D for Olares

This folder is an Olares app chart for Bolo 3D. The app is one HTML file, so the chart carries it
gzipped in a ConfigMap and serves it with nginx. No image of our own is needed.

Build the package from the repo root:

```bash
npm run olares     # writes dist/bolo-<version>.tgz
```

Install it on your Olares with `olares-cli` (signed in to your Olares):

```bash
olares-cli chart lint dist/bolo-1.1.2.tgz && olares-cli market upload dist/bolo-1.1.2.tgz && olares-cli market install bolo -s upload --version 1.1.2
```

To ship a new build, bump `version` in `Chart.yaml` and `metadata.version` (and `spec.versionName`)
in `OlaresManifest.yaml` together, run `npm run olares`, upload, then
`olares-cli market upgrade bolo -s upload --version <new>`.

Progress is saved in each browser, so a phone and a computer keep their own stars.

The manifest uses `apiVersion: 'v3'` (manifest 0.12.0), which Olares 1.12.6 and later require for uploaded
apps. Resources sit under `spec.accelerator` with `mode: cpu`.
