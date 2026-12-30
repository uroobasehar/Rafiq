# Buzz a friend: setup

The buzz feature sends a routine reminder (tahajjud, fajr, adhkar, quran) to a friend's phone through your own Firebase
project. It needs the Google sign-in build (see GOOGLE_SIGN_IN.md). Without it the Buzz screen explains that it is
unavailable, and nothing else changes.

## What is in the repo

- `firestore.rules`: who can read and write `pairs/{code}`, `buzzes/{id}` and each person's `users/{uid}/devices/{token}`.
- `firestore.indexes.json`: the index the 10-minute buzz limit needs.
- `functions/index.js`: the Cloud Function `sendBuzz` (region asia-south1). When a buzz is written it sends a push to the
  friend's phones in their language, limits a sender to 3 buzzes per friend in 10 minutes, and removes dead push tokens.
- `firebase.json`: lets `firebase deploy` find the rules, indexes and function.

## Deploy (once, by the Firebase project owner)

1. In the Firebase console, enable Firestore, Authentication (Google provider) and Cloud Functions. Cloud Functions needs
   the Blaze (pay-as-you-go) plan; the free tier covers small use.
2. From the repo root: `npm i -g firebase-tools`, then `firebase login` and `firebase use <your-project-id>`.
3. `cd functions && npm install && cd ..`, then `firebase deploy --only firestore,functions`.
4. The first buzz from the app shows an index link in the function log if the index is not built yet; the deploy normally
   creates it.

## Using it

Each person signs in with Google (More → Buzz a friend). One creates a joint code, the other enters it. Both then see
the four buzz buttons. Either can unlink, which ends the link for both. A code works for a week; the link lasts until
someone unlinks it.

## Privacy

The app stores only the joint code, the two Google user IDs in that pair, each phone's push token and language, and the
kind and time of each buzz. No free text is sent. Update the Data safety form and the privacy page if you publish
this version: the data is kept in your Firebase project, like the cloud backup.
