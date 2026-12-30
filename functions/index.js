/**
 * Sends the push for a buzz: when a member of a pair writes buzzes/{id}, every other member's phones get a notification
 * in their own language. Limits how many buzzes one sender can send to a friend in 10 minutes, and removes push tokens
 * that Firebase reports as dead. Only the fixed kinds below are sent.
 */
const { onDocumentCreated } = require('firebase-functions/v2/firestore');
const { initializeApp } = require('firebase-admin/app');
const { getFirestore, Timestamp } = require('firebase-admin/firestore');
const { getMessaging } = require('firebase-admin/messaging');

initializeApp();

const KINDS = ['tahajjud', 'fajr', 'adhkar', 'quran'];
const LIMIT = 3;
const WINDOW_MS = 10 * 60 * 1000;
const CHANNEL = 'rafeeq-buzz';
const TEXT = {
  tahajjud: { en: 'Time for tahajjud. Wake up and pray two rak\u02BCah.', ur: 'تہجد کا وقت ہے۔ اٹھیں اور دو رکعت پڑھیں۔', ar: 'حان وقت قيام الليل، قم وصلِّ ركعتين.' },
  fajr: { en: 'Fajr is time. Get up for the prayer.', ur: 'فجر کا وقت ہو گیا۔ نماز کے لیے اٹھ جائیں۔', ar: 'حان وقت الفجر، قم للصلاة.' },
  adhkar: { en: 'Your friend is reminding you of your adhkar.', ur: 'آپ کے دوست آپ کو اذکار یاد دلا رہے ہیں۔', ar: 'صديقك يذكّرك بالأذكار.' },
  quran: { en: 'Time for your Quran. Read a few verses today.', ur: 'قرآن کا وقت ہے۔ آج چند آیات ضرور پڑھیں۔', ar: 'حان وقت ورد القرآن، اقرأ بعض الآيات اليوم.' },
};

exports.sendBuzz = onDocumentCreated({ document: 'buzzes/{id}', region: 'asia-south1' }, async (event) => {
  const snap = event.data;
  if (!snap) return;
  const buzz = snap.data();
  const db = getFirestore();
  if (!buzz || !KINDS.includes(buzz.kind) || typeof buzz.from !== 'string' || typeof buzz.pairId !== 'string') {
    await snap.ref.delete();
    return;
  }

  const pair = await db.collection('pairs').doc(buzz.pairId).get();
  const members = pair.exists ? pair.data().members || [] : [];
  if (!members.includes(buzz.from)) {
    await snap.ref.delete();
    return;
  }

  // Rate limit: at most LIMIT buzzes from this sender to this pair in the window; extra ones are dropped.
  const since = Timestamp.fromMillis(Date.now() - WINDOW_MS);
  const recent = await db
    .collection('buzzes')
    .where('pairId', '==', buzz.pairId)
    .where('from', '==', buzz.from)
    .where('createdAt', '>=', since)
    .get();
  if (recent.size > LIMIT) {
    await snap.ref.delete();
    return;
  }

  const others = members.filter((m) => m !== buzz.from);
  for (const friend of others) {
    const devices = await db.collection('users').doc(friend).collection('devices').get();
    for (const dev of devices.docs) {
      const { token, lang } = dev.data();
      if (!token) continue;
      const l = lang === 'ur' || lang === 'ar' ? lang : 'en';
      try {
        await getMessaging().send({
          token,
          notification: { title: 'Rafeeq', body: TEXT[buzz.kind][l] },
          data: { kind: buzz.kind, pairId: buzz.pairId },
          android: {
            priority: 'high',
            notification: { channelId: CHANNEL, defaultVibrateTimings: false, vibrateTimingsMillis: ['0.4s', '0.2s', '0.4s'] },
          },
        });
      } catch (err) {
        const code = err && err.code ? String(err.code) : '';
        if (code.includes('registration-token-not-registered') || code.includes('invalid-argument')) {
          await dev.ref.delete();
        }
      }
    }
  }
});
