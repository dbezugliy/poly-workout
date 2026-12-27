# Poly Workout

A personal Android workout app with a low poly lifter who shows every exercise, set in a 3D basement gym. Everything runs and stays on the phone; the app has no internet permission.

A workout goes main set, second set, superset, finisher. Pick tickets, lock in reps, sets and weight, then lift. Minus and plus next to Finish change that set and the saved weight for that rep range. Finished workouts land on the calendar. Each profile has its own weights and history.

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

- `web/src/exercises.js`: every exercise, as poses in metres. Add one here and it gets its ticket, its room scene and its weights.
- `web/src/rig.js`: the lifter. `gear.js`: equipment. `room.js`: the basement and where each exercise happens.
- `web/src/stage.js`: camera and lens. `tickets.js`: ticket loops. `motion.js`: springs and wipes.
- `web/src/store.js`: weights, workouts and profiles. `main.js`: the screens.
- `app/`: the Android shell, which shows the bundled screens and saves to a file.

## Development

    cd web && npm ci
    npm run dev      # then open http://localhost:5199, or /lab.html for all loops at once
    npm test
    npm run build    # bundles the screens into the Android app
    cd .. && ./gradlew assembleDebug    # "Poly Workout (test)", installs next to the release
