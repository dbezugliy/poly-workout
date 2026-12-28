# Poly Workout

A personal Android workout app with a low poly lifter who shows every exercise, set in a 3D basement gym. Workouts and weights stay on the phone.

Three optional features reach further. **Strava** activities are read from the phone's Health Connect and shown on the calendar. **Workout buddies** share the chosen exercises and each character's look (never weights) between phones through [HiveMQ's public broker](https://www.hivemq.com/mqtt/public-mqtt-broker/), encrypted with a key made from the shared code. **Darebee mode** reads the public list of workout names and labels from [darebee.com](https://darebee.com) and shows a workout's own page there in a window. Darebee does not allow its artwork in apps, so none is included.

A workout goes main set, second set, superset, finisher. Star favorites per section, swipe a ticket to see the muscles it trains, lock in reps, sets and weight, then lift. Every set logs its own weight and reps, with last time's numbers above it. A better number adds a dated step to that exercise's progress bar. Finished workouts land on the calendar. Each profile has its own weights and history.

## Releasing an update

One-time setup:

1. Run `setup-signing.ps1` and back up the folder it creates. Losing that key means uninstalling the app to update it.
2. On GitHub: Settings, Secrets and variables, Actions. Add `KEYSTORE_BASE64` and `KEYSTORE_PASSWORD` from the matching .txt files.
3. On the phone: in Obtainium, tap Add App and paste the repository URL.

Every update after that: commit, push, then push a version tag.

    git tag v1.0.1
    git push origin v1.0.1

GitHub Actions tests, builds, signs and publishes the APK. Obtainium offers it as an update, and app data is kept.

## Where things are

- `web/src/exercises.js`: every exercise, as poses in metres. Add one here (with its muscles) and it gets its ticket, its room scene and its weights.
- `web/src/rig.js`: the lifter. `rig-look.js`: what the character creator can change. `anatomy.js`: the muscle figure. `gear.js`: equipment. `room.js`: the basement and where each exercise happens.
- `web/src/stage.js`: camera and lens. `tickets.js`: ticket loops. `motion.js`: springs and wipes.
- `web/src/store.js`: weights, workouts and profiles. `main.js`: the screens.
- `app/`: the Android shell, which shows the bundled screens and saves to a file.

## Development

    cd web && npm ci
    npm run dev      # then open http://localhost:5199, or /lab.html for all loops at once
    npm test
    npm run build    # bundles the screens into the Android app
    cd .. && ./gradlew assembleDebug    # "Poly Workout (test)", installs next to the release
