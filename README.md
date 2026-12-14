# Bolo 3D

A learning adventure for a 4-year-old with a 3D pet that grows as he learns.
Everything runs in one web page (three.js), in landscape, on a phone, tablet or computer.

## What's inside

- **A playroom** with a pet to feed, bathe, dress, put to bed and play with. Tap the window to see the weather.
- **Learning journeys** in four subjects, each topic with Easy, Medium and Hard paths and a challenge at the end:
  - **Maths:** counting to 10, then in tens to 100 and hundreds to 1000; adding, taking away, shapes, patterns; writing 0 to 9.
  - **English:** letter sounds, tracing letters, first words, action words.
  - **Chinese 中文:** picture characters, counting 一 二 三 and brush writing with real stroke order.
  - **Habits and focus:** calm breathing, brushing teeth and bath time.
- **Rewards:** stars, new outfits, and the pet evolves after Hard challenges.
- **The street outside** (tap the front door on the right of the room and the pet walks over, opens it and goes out): a star bank that swaps stars for coins one by one, a supermarket where you pay 1 to 5 coins by counting them onto the dish, and a toy shop where toys cost 6 to 10 and you count on from a 5 coin. Food goes to the pet; toys stay on the street.
- **A star chart** on the wall (tap it and the pet walks over): a week of good jobs that a grown-up stamps with stars behind the PIN, wishes to spend stars on, and badges. It uses the same stars as the rest of the app. Adapted from [Reward-kids-behaviour-](https://github.com/anduslim/Reward-kids-behaviour-).
- **A playground** at the end of the street (the gate on the right): a sandpit where you drag or tap sand blocks, towers, roofs and flags to build a castle (the bucket knocks it down), a slide and two swings. On the Olares app, pets from other phones and tablets meet here: you see each other with name tags, build in the same sandpit, take turns on the swings and tap a friend to wave. A badge on the gate shows how many pets are there. Only the pet's name, kind and colour are shared, and nothing is kept once everyone leaves. In the plain page the playground is for one child.
- **Christmas** (1 December to 6 January): snow falls on the street and the playground, the shops get snowy roofs and lights, the lamps become candy canes with wreaths, and the playground has a tree that lights up when tapped, with presents that pop open. Add `?xmas=1` or `?xmas=0` to the address to turn it on or off.
- **A video shop** on the street: each video costs 5 stars. Bought videos wait on the TV at home, and tapping one there opens it in YouTube (one watch per video). The shop starts with YouTube searches for kids' topics; grown-ups can swap in exact YouTube links behind the PIN.
- **Picture books** on the shelf: tap one and the pet takes it down and reads it aloud, a page at a time.
- **A calendar** of what was played and which good jobs were done each day. Progress is saved in the browser.

All characters and art are original.

## Build and run

```bash
npm ci
npm run build      # writes index.html, a single self-contained page
```

Open `index.html` in a browser. No server is needed.

## Checks

```bash
npm test               # learning content: games, icons, stroke data, counting ranges
npm run test:browser   # headless Chrome: every activity starts, and phone-size layout checks
npm run check          # build + both
```

The browser tests check the two phone sizes the app is used on most (742x295 and 844x390 in landscape):
buttons at least 38px, nothing under the round corner button, level cards on screen, and zoom turned off.
Screenshots land in `test-results/`.

GitHub Actions runs all of this on every push and pull request. Changing the `version` in package.json on main (or pushing a tag like `v1.0.0`)
builds the page, runs the checks and publishes a release with `index.html` attached.

## Layout

- `src/` game code (`main.js` entry, `curriculum.js` learning content, `games_*.js` activities, `letters.js` handwriting paths, `chars/` Chinese stroke data)
- `src/template.html` page shell and styles
- `tools/build.mjs` bundles everything into `index.html`
- `tests/` content and browser checks

Chinese stroke data comes from the Make Me a Hanzi project (Arphic Public License); three.js is MIT.

## Grown-ups PIN

The key button on the learning pages and the map opens a "Grown-ups only" keypad. The first time, a grown-up answers a sum (like 15 × 9) and picks a 4-digit PIN. After that the PIN opens a menu to open a locked level, every stop on a path, or everything (levels, stops and outfits), lock it all again, or change the PIN. Three wrong PINs pause the keypad for 30 seconds, and "Forgot PIN?" asks a new sum. The PIN is stored on the device only, as a hash.

## Pull requests and reviews

Every change goes through a pull request into `main`. CI runs the checks, and Factory Droid reviews the code and security of each PR automatically. Comment `@droid review` on a PR to ask for another review. Droid needs a `FACTORY_API_KEY` repository secret.

## Run it on Olares

`npm run olares` builds `dist/bolo-<version>.tgz`, an Olares app package. See [olares/bolo/README.md](olares/bolo/README.md) to install it with `olares-cli`.
