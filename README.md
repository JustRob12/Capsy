# Capsy

A payday budget app for Android and iPhone. It sets aside your bills, then shows what is safe to spend each day. Everything is saved on the phone, in an encrypted database. There is no server and no bank connection, so balances are typed by hand.

## Run it

```sh
npm install
npx expo run:android   # or: npx expo run:ios
```

The app uses native parts that Expo Go does not have, so it needs its own build. After the first one, `npm start` is enough.

## Build the APK

Once per computer and project:

```sh
npx eas-cli login
npx eas-cli init
```

Then:

```sh
npx eas-cli build -p android --profile preview --local
```

This needs a JDK and the Android SDK. For the Play Store or the App Store, use `--profile production`.

Keep the signing key that EAS makes. An update only installs over an app signed with the same key.

## Where things are

| Folder | What is in it |
| --- | --- |
| `src/app` | Screens. The file name is the route |
| `src/components` | Shared pieces, such as Kin, the wallet card and the sheets |
| `src/domain` | Paydays, budgets, receipt, QR code and speech reading. Plain functions with tests |
| `src/services` | Reminders, trip fares, passcode, backup, receipt scanner |
| `src/store` | Saved data |
| `src/theme` | Colors and fonts |

```sh
npm test
npm run typecheck
```

`npm run web` shows a preview in the browser. It keeps its data in the browser without encryption, and has no receipt scanner, reminders or trip fares.

## Good to know

- Bank and e-wallet logos belong to their owners. Ask each one for permission before the app goes on a store.
- Trip fares reads location in the background. Google Play and the App Store both ask for a reason for that during review.
- Settings has sample data for trying the app.
