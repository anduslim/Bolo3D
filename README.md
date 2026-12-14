# Bolo 3D Olares package

This branch only holds the built Olares app package, so it can be downloaded with curl.
It is built with `npm run olares` (1.1.9 from PR 12, the playground and Christmas, manifest apiVersion v3). See `olares/bolo/README.md` on `main`.

```
rm -f bolo-*.tgz && curl -fLO https://raw.githubusercontent.com/anduslim/Bolo3D/olares-package/bolo-1.1.9.tgz && olares-cli market upload bolo-1.1.9.tgz && olares-cli market install bolo -s upload --version 1.1.9
```
