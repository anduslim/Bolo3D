# Bolo 3D Olares package

This branch only holds the built Olares app package, so it can be downloaded with curl.
It is built from `main` with `npm run olares`. See `olares/bolo/README.md` on `main`.

```
curl -fLO https://raw.githubusercontent.com/anduslim/Bolo3D/olares-package/bolo-1.1.0.tgz
olares-cli market upload bolo-1.1.0.tgz && olares-cli market install bolo -s upload --version 1.1.0
```
