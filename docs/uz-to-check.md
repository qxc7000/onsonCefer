# Uzbek to check with a native speaker

Every Uzbek string added or changed by the admin-and-bot job, with its key and
the English beside it. The owner reads these with a native speaker before the
deploy. The wording comes from `docs/blueprints/`; nothing here was invented.

**Apostrophes:** `oʻ` and `gʻ` take U+02BB, never a plain quote. A test in
`src/lib/i18n/dict.test.ts` fails the build if one slips in.

---

## The bot (`src/bot/messages.ts`)

| Key | Uzbek | English |
|---|---|---|
| `paymentsSoon` | 💳 Toʻlovlar tez orada ochiladi. ❓ Yordam → ✉️ Bizga yozish tugmasini bosing, sizni yozib qoʻyamiz. | 💳 Payments open soon. Tap ❓ Help → ✉️ Write to us, and we'll book you in. |
| `chooseAbove` | 👇 Iltimos, quyidagi tugmalardan birini tanlang. | 👇 Please choose with the buttons below. |
| `payWaiting` | 📸 Toʻlov skrinshotingizni kutyapmiz. Uni shu yerga rasm qilib yuboring: 📎 → Rasm. Buyurtma kodi: {code} | 📸 We're waiting for your payment screenshot. Send it here as a photo: 📎 → Photo. Booking code: {code} |
| `noBookingForPhoto` | 📸 Toʻlov kutayotgan buyurtma yoʻq, shuning uchun bu rasmni qabul qila olmaymiz. Yozilish uchun 📝 Testga yozilish tugmasini bosing. | 📸 There's no booking waiting for payment, so we can't use this picture. To book, tap 📝 Book a test. |
| `whichBooking` | 📸 Bu toʻlov qaysi buyurtma uchun? | 📸 Which booking is this payment for? |
| `alreadyChecking` | 📩 {code} buyurtmangiz skrinshoti bizda bor, uni tekshiryapmiz. Shu yerga yozamiz. | 📩 We already have your screenshot for {code} and we're checking it. We'll write to you here. |
| `alreadyConfirmed` | ✅ {code} buyurtmangiz allaqachon tasdiqlangan. Boshqa hech narsa yuborish shart emas. | ✅ Booking {code} is already confirmed. There's nothing more to send. |
| `bookingClosed` | Bu buyurtma ({code}) yopilgan. Qaytadan yozilish uchun 📝 Testga yozilish tugmasini bosing. | This booking ({code}) is closed. To book again, tap 📝 Book a test. |
| `lateAfterExpiry` | ⌛ Skrinshotingiz kelguncha bu buyurtmaning muddati tugagan edi. Uni markazga yubordik, shu yerga yozamiz. | ⌛ This booking had ended before your screenshot arrived. We've passed it to the centre and will write to you here. |
| `tooBig` | 📸 Bu fayl juda katta. Skrinshotni fayl emas, rasm qilib yuboring (📎 → Rasm). | 📸 That file is too big. Send the screenshot as a photo (📎 → Photo), not as a file. |
| `writeText` | ✉️ Iltimos, savolingizni matn bilan, bitta xabarda yozing. | ✉️ Please write your question as text, in one message. |
| `oldButton` | Bu xabar eskirgan. Iltimos, eng oxirgisidan foydalaning. | This message is out of date. Please use the latest one. |
| `cantCancel` | Bu buyurtmani endi bekor qilib boʻlmaydi. | This booking can't be cancelled any more. |
| `slotFull` | 😕 Bu vaqtda joy hozirgina tugadi. Iltimos, boshqasini tanlang. | 😕 That time has just filled up. Please pick another. |
| `phoneSaved` | 📱 Raqam saqlandi. | 📱 Number saved. |
| `openBookingExists` | 💳 Toʻlov kutayotgan buyurtmangiz bor: {test} · {code}. Toʻlab, skrinshotni shu yerga yuboring yoki uni bekor qiling. | 💳 You have a booking waiting for payment: {test} · {code}. Pay it and send the screenshot here, or cancel it. |
| `showPayment` | 💳 Toʻlov maʼlumotlari | 💳 Show payment |
| `cancelIt` | ✖️ Bekor qilish | ✖️ Cancel it |
| `bookAnother` | 📝 Boshqa testga yozilish | 📝 Book another test |
| `bookAgain` | 📝 Qaytadan yozilish | 📝 Book again |
| `openWebsite` | 🌐 Saytni ochish | 🌐 Open the website |
| `allOnWebsite` | 🌐 Barcha testlarim saytda | 🌐 All my tests on the website |
| `payButton` | 💳 Toʻlash · {code} | 💳 Pay · {code} |
| `openTestFor` | ▶️ Testni ochish · {test} | ▶️ Open the test · {test} |
| `seeResultFor` | 📊 Natijamni koʻrish · {test} | 📊 See my result · {test} |
| `loginDoneWebsite` | ✅ Kirdingiz. Saytga qayting — u oʻzi davom etadi. | ✅ You're logged in. Go back to the website — it continues by itself. |
| `loginDoneCentre` | ✅ Kirdingiz. Markazdagi kompyuterga qarang — u oʻzi davom etadi. | ✅ You're logged in. Look at the centre computer — it continues by itself. |
| `confirmedDesk` | ✅ Siz kassada roʻyxatga olindingiz. 📝 {test}. Markazdagi kompyuterga QR kod orqali kiring. | ✅ You're booked in at the desk. 📝 {test}. Log in at the centre computer with the QR code. |
| `retryGivenCentre` | 🎁 Xushxabar: {test} uchun sizga yana bir imkoniyat berildi. Markazimizga keling va avvalgidek kompyuterda kiring. | 🎁 Good news: you have one more try at {test}. Come to our centre and log in at the computer as before. |

| `oneAtATime` | 📅 Sizda bu vaqtda buyurtma bor. Iltimos, boshqa vaqtni tanlang. | 📅 You already have a booking at that time. Please pick another. |

**Also changed:** `teacherMade` had an ASCII apostrophe in "CeferMock'da"; it is
now "CeferMockʼda" (U+02BC).

## The website (`src/lib/i18n/dict.ts`)

Nothing yet.
