// Every bot message and button, in Uzbek (Latin) and English.
// Send with parse_mode "HTML". Escape anything a user typed (names) before
// putting it in a message: & < > must become &amp; &lt; &gt;.
// Copy this file to src/bot/messages.ts (or wherever the bot lives).

export type BotLang = "uz" | "en";

const en = {
  // Shown before anything else when the bot doesn't know their language yet.
  // Same text in both languages, so it is outside the dictionary: see LANG_PICK.

  welcome: (name: string) =>
    `👋 <b>Welcome to CeferMock, ${name}!</b>\n\n` +
    `Mock exams in the real Multilevel format.\n\n` +
    `📝 Book a test — online or at our centre\n` +
    `📊 Get your results right here\n\n` +
    `Choose below 👇`,

  // Main menu: a reply keyboard that stays under the message box.
  menu: {
    book: "📝 Book a test",
    myTests: "📋 My tests",
    website: "🌐 Website",
    help: "❓ Help",
    language: "🌍 Language",
  },
  useButtons: "Please use the buttons below 👇",

  // ---- booking ----
  pickKind: "📝 <b>Which test?</b>",
  kind: {
    full: "🧩 Full mock",
    listening: "🎧 Listening",
    reading: "📖 Reading",
    writing: "✍️ Writing",
    speaking: "🎙 Speaking",
  },
  kindButton: (label: string, price: string) => `${label} — ${price}`,
  kindNote: "🧩 Full mock = all four parts, the best value.\n✍️ Writing and 🎙 Speaking take more work to check, so they cost more.",
  pickTest: (kind: string) => `${kind}: <b>which one?</b>`,
  pickPlace:
    "📍 <b>Where will you take it?</b>\n\n" +
    "🏫 <b>At our centre</b> ⭐ Recommended\nComputer, headphones and microphone are ready. A quiet room.\n\n" +
    "🏠 <b>Online, at home</b>\nOn your own computer. You need headphones and a microphone.",
  centre: "🏫 At our centre ⭐",
  online: "🏠 Online, at home",
  pickDay: "📅 <b>Pick a day</b>",
  pickTime: (day: string) => `🕐 <b>${day}</b> — pick a time`,
  timeButton: (time: string, seats: number) => `${time} · ${seats} ${seats === 1 ? "seat" : "seats"}`,
  noTimes: "😕 No free times in the next two weeks. Please check again later.",
  askName: "👤 <b>Your full name?</b>\nFirst name and surname, as on your ID. It goes on your result.",
  useName: (name: string) => `✅ Use: ${name}`,
  badName: "Please write your first name and surname.",
  askPhone: "📱 <b>Your phone number?</b>\nTap the button below. We only call if something changes with your booking.",
  sharePhone: "📱 Share my phone number",
  badPhone: "Please tap 📱 Share my phone number, or write it like +998 90 123 45 67.",
  summary: (s: { test: string; place: string; time: string | null; name: string; phone: string; price: string }) =>
    `🧾 <b>Check your booking</b>\n\n` +
    `📝 Test: <b>${s.test}</b>\n` +
    `📍 Place: <b>${s.place}</b>\n` +
    (s.time ? `🕐 Time: <b>${s.time}</b>\n` : "") +
    `👤 Name: <b>${s.name}</b>\n` +
    `📱 Phone: <b>${s.phone}</b>\n` +
    `💰 Price: <b>${s.price}</b>\n\n` +
    `❗ Payments are not refunded.`,
  correct: "✅ Correct, go to payment",
  change: "✏️ Change",
  pay: (s: { price: string; card: string; holder: string; code: string }) =>
    `💳 <b>Payment</b>\n\n` +
    `1️⃣ Send <b>${s.price}</b> to this card from Click, Payme or your bank app:\n` +
    `<code>${s.card}</code>\n` +
    `👤 ${s.holder}\n\n` +
    `2️⃣ Take a screenshot of the payment.\n` +
    `3️⃣ <b>Send that screenshot into this chat, as a photo</b> 📸\n` +
    `Use the 📎 button and choose the picture. Not as a file.\n\n` +
    `Booking code: <code>${s.code}</code>\n` +
    `❗ Payments are not refunded.`,
  copyCard: "📋 Copy card number",
  cancelBooking: "✖️ Cancel booking",
  notAPhoto: "📸 Please send the screenshot as a photo.",
  gotScreenshot: "📩 <b>Got it!</b> We're checking your payment.\n⏳ Usually under an hour during working hours. We'll write to you here.",
  cancelled: "✖️ Booking cancelled.",
  expired: "⌛ Your booking ended because we didn't get the payment within 2 hours. You can book again any time.",
  back: "⬅️ Back",
  cancel: "✖️ Cancel",

  // ---- after we check ----
  confirmedOnline: (test: string) =>
    `✅ <b>Payment confirmed!</b>\n\n` +
    `📝 <b>${test}</b> is open for you on the website.\n\n` +
    `Before you start, have ready:\n🖥 a computer in a quiet place\n🎧 headphones\n🎙 a microphone\n📄 paper and a pen for Writing\n\n` +
    `❗ Once you press Start, the test counts. No refunds.`,
  openTest: "▶️ Open the test",
  confirmedCentre: (s: { test: string; when: string; address: string }) =>
    `✅ <b>Payment confirmed!</b>\n\n` +
    `🏫 See you at our centre:\n📝 ${s.test}\n📅 <b>${s.when}</b>\n📍 ${s.address}\n\n` +
    `Come 10 minutes early and bring your ID.`,
  rejected: (reason: string) =>
    `❌ <b>We couldn't confirm your payment.</b>\nReason: ${reason}\n\nSend a new screenshot here 📸`,
  reminder: (s: { time: string; address: string }) =>
    `⏰ <b>Reminder:</b> your test is tomorrow at <b>${s.time}</b>.\n📍 ${s.address}\nCome 10 minutes early and bring your ID.`,
  retryGiven: (test: string) => `🎁 Good news: you have one more try at <b>${test}</b>. It's open on the website.`,
  resultReady: (test: string) => `📊 <b>Your result is ready!</b>\n${test}`,
  seeResult: "📊 See my result",

  // ---- my tests ----
  myTestsTitle: "📋 <b>My tests</b>",
  myTestsEmpty: "You haven't booked a test yet.",
  status: {
    awaiting: "💳 Waiting for payment",
    checking: "⏳ Checking payment",
    rejected: "❌ Payment not found",
    confirmed: "✅ Booked",
    in_progress: "📝 In progress",
    marking: "🔍 Being marked",
    done: "📊 Result ready",
  },

  // ---- login (from the website QR) ----
  loginAsk: (where: "website" | "centre"): string =>
    where === "centre" ? "🔐 <b>Log in to CeferMock on the centre computer?</b>" : "🔐 <b>Log in to the CeferMock website?</b>",
  loginYes: "✅ Yes, log me in",
  loginNo: "✖️ No",
  loginDone: "✅ You're logged in. Go back to the website — it continues by itself.",
  loginDeclined: "✖️ Cancelled. Nobody was logged in.",
  loginExpired: "⌛ This code has expired. Make a new one on the website.",

  // ---- help ----
  help:
    "❓ <b>Help</b>\n\n" +
    "📝 <b>Book a test</b> — choose a test and a place, pay, send the screenshot.\n" +
    "📋 <b>My tests</b> — your bookings and results.\n" +
    "🌐 <b>Website</b> — take online tests and see full results.\n\n" +
    "❗ Payments are not refunded.\n\n" +
    "Something else? Tap ✉️ below and write one message.",
  writeToUs: "✉️ Write to us",
  writeNow: "✉️ Write your question in one message.",
  sentToUs: "📨 Sent. We'll reply here if needed.",
  language: "🌍 Choose your language",
  languageSet: "✅ Language: English",
  teacherMade: (site: string) => `🧑‍🏫 You're now a teacher on CeferMock. Log in at ${site}/login`,

  /* ---- 02 §8: one message per thing that can go wrong ---- */
  paymentsSoon: "💳 Payments open soon. Tap ❓ Help → ✉️ Write to us, and we'll book you in.",
  chooseAbove: "👇 Please choose with the buttons below.",
  payWaiting: (code: string) =>
    `📸 We're waiting for your payment screenshot. Send it here as a photo: 📎 → Photo.\nBooking code: <code>${code}</code>`,
  noBookingForPhoto:
    "📸 There's no booking waiting for payment, so we can't use this picture. To book, tap 📝 Book a test.",
  whichBooking: "📸 Which booking is this payment for?",
  alreadyChecking: (code: string) =>
    `📩 We already have your screenshot for <code>${code}</code> and we're checking it. We'll write to you here.`,
  alreadyConfirmed: (code: string) =>
    `✅ Booking <code>${code}</code> is already confirmed. There's nothing more to send.`,
  bookingClosed: (code: string) =>
    `This booking (<code>${code}</code>) is closed. To book again, tap 📝 Book a test.`,
  lateAfterExpiry:
    "⌛ This booking had ended before your screenshot arrived. We've passed it to the centre and will write to you here.",
  tooBig: "📸 That file is too big. Send the screenshot as a photo (📎 → Photo), not as a file.",
  writeText: "✉️ Please write your question as text, in one message.",
  /** A callback toast. Telegram cuts these at 200 characters. */
  oldButton: "This message is out of date. Please use the latest one.",
  cantCancel: "This booking can't be cancelled any more.",
  slotFull: "😕 That time has just filled up. Please pick another.",
  oneAtATime: "📅 You already have a booking at that time. Please pick another.",
  phoneSaved: "📱 Number saved.",
  openBookingExists: (test: string, code: string) =>
    `💳 You have a booking waiting for payment:\n<b>${test}</b> · <code>${code}</code>\n\nPay it and send the screenshot here, or cancel it.`,
  showPayment: "💳 Show payment",
  cancelIt: "✖️ Cancel it",
  bookAnother: "📝 Book another test",
  bookAgain: "📝 Book again",
  openWebsite: "🌐 Open the website",
  allOnWebsite: "🌐 All my tests on the website",
  payButton: (code: string) => `💳 Pay · ${code}`,
  openTestFor: (test: string) => `▶️ Open the test · ${test}`,
  seeResultFor: (test: string) => `📊 See my result · ${test}`,
  loginDoneWebsite: "✅ You're logged in. Go back to the website — it continues by itself.",
  loginDoneCentre: "✅ You're logged in. Look at the centre computer — it continues by itself.",
  confirmedDesk: (test: string) =>
    `✅ <b>You're booked in at the desk.</b>\n📝 ${test}\n\nLog in at the centre computer with the QR code.`,
  retryGivenCentre: (test: string) =>
    `🎁 Good news: you have one more try at <b>${test}</b>. Come to our centre and log in at the computer as before.`,
};

export type BotDict = typeof en;

const uz: BotDict = {
  welcome: (name: string) =>
    `👋 <b>CeferMockʼga xush kelibsiz, ${name}!</b>\n\n` +
    `Haqiqiy Multilevel formatidagi mock imtihonlar.\n\n` +
    `📝 Testga yozilish — onlayn yoki markazimizda\n` +
    `📊 Natijalaringizni shu yerda olasiz\n\n` +
    `Quyidan tanlang 👇`,
  menu: {
    book: "📝 Testga yozilish",
    myTests: "📋 Mening testlarim",
    website: "🌐 Sayt",
    help: "❓ Yordam",
    language: "🌍 Til",
  },
  useButtons: "Iltimos, quyidagi tugmalardan foydalaning 👇",

  pickKind: "📝 <b>Qaysi test?</b>",
  kind: {
    full: "🧩 Toʻliq mock",
    listening: "🎧 Listening",
    reading: "📖 Reading",
    writing: "✍️ Writing",
    speaking: "🎙 Speaking",
  },
  kindButton: (label: string, price: string) => `${label} — ${price}`,
  kindNote: "🧩 Toʻliq mock = toʻrtala qism, eng foydali tanlov.\n✍️ Writing va 🎙 Speaking tekshirish koʻproq ish talab qiladi, shuning uchun qimmatroq.",
  pickTest: (kind: string) => `${kind}: <b>qaysi biri?</b>`,
  pickPlace:
    "📍 <b>Testni qayerda topshirasiz?</b>\n\n" +
    "🏫 <b>Markazimizda</b> ⭐ Tavsiya etiladi\nKompyuter, quloqchin va mikrofon tayyor. Tinch xona.\n\n" +
    "🏠 <b>Onlayn, uyda</b>\nOʻz kompyuteringizda. Quloqchin va mikrofon kerak.",
  centre: "🏫 Markazimizda ⭐",
  online: "🏠 Onlayn, uyda",
  pickDay: "📅 <b>Kunni tanlang</b>",
  pickTime: (day: string) => `🕐 <b>${day}</b> — vaqtni tanlang`,
  timeButton: (time: string, seats: number) => `${time} · ${seats} ta joy`,
  noTimes: "😕 Keyingi ikki haftada boʻsh vaqt yoʻq. Keyinroq yana tekshiring.",
  askName: "👤 <b>Ism va familiyangiz?</b>\nHujjatingizdagidek yozing. Natijangizda shu ism chiqadi.",
  useName: (name: string) => `✅ Shu ism: ${name}`,
  badName: "Iltimos, ism va familiyangizni yozing.",
  askPhone: "📱 <b>Telefon raqamingiz?</b>\nQuyidagi tugmani bosing. Faqat buyurtmangizda oʻzgarish boʻlsa qoʻngʻiroq qilamiz.",
  sharePhone: "📱 Raqamimni yuborish",
  badPhone: "Iltimos, 📱 Raqamimni yuborish tugmasini bosing yoki +998 90 123 45 67 koʻrinishida yozing.",
  summary: (s) =>
    `🧾 <b>Buyurtmangizni tekshiring</b>\n\n` +
    `📝 Test: <b>${s.test}</b>\n` +
    `📍 Joy: <b>${s.place}</b>\n` +
    (s.time ? `🕐 Vaqt: <b>${s.time}</b>\n` : "") +
    `👤 Ism: <b>${s.name}</b>\n` +
    `📱 Telefon: <b>${s.phone}</b>\n` +
    `💰 Narx: <b>${s.price}</b>\n\n` +
    `❗ Toʻlov qaytarilmaydi.`,
  correct: "✅ Toʻgʻri, toʻlovga oʻtish",
  change: "✏️ Oʻzgartirish",
  pay: (s) =>
    `💳 <b>Toʻlov</b>\n\n` +
    `1️⃣ <b>${s.price}</b>ni Click, Payme yoki bank ilovangiz orqali shu kartaga oʻtkazing:\n` +
    `<code>${s.card}</code>\n` +
    `👤 ${s.holder}\n\n` +
    `2️⃣ Toʻlov skrinshotini oling.\n` +
    `3️⃣ <b>Oʻsha skrinshotni shu chatga rasm qilib yuboring</b> 📸\n` +
    `📎 tugmasini bosib rasmni tanlang. Fayl sifatida emas.\n\n` +
    `Buyurtma kodi: <code>${s.code}</code>\n` +
    `❗ Toʻlov qaytarilmaydi.`,
  copyCard: "📋 Karta raqamini nusxalash",
  cancelBooking: "✖️ Buyurtmani bekor qilish",
  notAPhoto: "📸 Iltimos, skrinshotni rasm qilib yuboring.",
  gotScreenshot: "📩 <b>Qabul qilindi!</b> Toʻlovingizni tekshiryapmiz.\n⏳ Ish vaqtida odatda bir soatdan kam vaqt oladi. Shu yerga yozamiz.",
  cancelled: "✖️ Buyurtma bekor qilindi.",
  expired: "⌛ Toʻlov 2 soat ichida kelmagani uchun buyurtmangiz bekor boʻldi. Istalgan vaqtda qaytadan yozilishingiz mumkin.",
  back: "⬅️ Orqaga",
  cancel: "✖️ Bekor qilish",

  confirmedOnline: (test: string) =>
    `✅ <b>Toʻlov tasdiqlandi!</b>\n\n` +
    `📝 <b>${test}</b> saytda siz uchun ochildi.\n\n` +
    `Boshlashdan oldin tayyorlang:\n🖥 tinch joyda kompyuter\n🎧 quloqchin\n🎙 mikrofon\n📄 Writing uchun qogʻoz va ruchka\n\n` +
    `❗ Start bosilgach, test hisoblanadi. Toʻlov qaytarilmaydi.`,
  openTest: "▶️ Testni ochish",
  confirmedCentre: (s) =>
    `✅ <b>Toʻlov tasdiqlandi!</b>\n\n` +
    `🏫 Markazimizda kutamiz:\n📝 ${s.test}\n📅 <b>${s.when}</b>\n📍 ${s.address}\n\n` +
    `10 daqiqa oldin keling va hujjatingizni olib keling.`,
  rejected: (reason: string) =>
    `❌ <b>Toʻlovingizni tasdiqlay olmadik.</b>\nSabab: ${reason}\n\nYangi skrinshotni shu yerga yuboring 📸`,
  reminder: (s) =>
    `⏰ <b>Eslatma:</b> testingiz ertaga soat <b>${s.time}</b>da.\n📍 ${s.address}\n10 daqiqa oldin keling va hujjatingizni olib keling.`,
  retryGiven: (test: string) => `🎁 Xushxabar: <b>${test}</b> uchun sizga yana bir imkoniyat berildi. U saytda ochiq.`,
  resultReady: (test: string) => `📊 <b>Natijangiz tayyor!</b>\n${test}`,
  seeResult: "📊 Natijamni koʻrish",

  myTestsTitle: "📋 <b>Mening testlarim</b>",
  myTestsEmpty: "Hali hech qaysi testga yozilmagansiz.",
  status: {
    awaiting: "💳 Toʻlov kutilmoqda",
    checking: "⏳ Toʻlov tekshirilmoqda",
    rejected: "❌ Toʻlov topilmadi",
    confirmed: "✅ Yozildingiz",
    in_progress: "📝 Jarayonda",
    marking: "🔍 Tekshirilmoqda",
    done: "📊 Natija tayyor",
  },

  loginAsk: (where) =>
    where === "centre" ? "🔐 <b>Markazdagi kompyuterda CeferMockʼga kirasizmi?</b>" : "🔐 <b>CeferMock saytiga kirasizmi?</b>",
  loginYes: "✅ Ha, kirish",
  loginNo: "✖️ Yoʻq",
  loginDone: "✅ Kirdingiz. Saytga qayting — u oʻzi davom etadi.",
  loginDeclined: "✖️ Bekor qilindi. Hech kim kirmadi.",
  loginExpired: "⌛ Bu kodning vaqti tugagan. Saytda yangisini oling.",

  help:
    "❓ <b>Yordam</b>\n\n" +
    "📝 <b>Testga yozilish</b> — test va joyni tanlang, toʻlang, skrinshot yuboring.\n" +
    "📋 <b>Mening testlarim</b> — buyurtmalaringiz va natijalaringiz.\n" +
    "🌐 <b>Sayt</b> — onlayn testlar va toʻliq natijalar.\n\n" +
    "❗ Toʻlov qaytarilmaydi.\n\n" +
    "Boshqa savol? Quyidagi ✉️ tugmani bosing va bitta xabar yozing.",
  writeToUs: "✉️ Bizga yozish",
  writeNow: "✉️ Savolingizni bitta xabarda yozing.",
  sentToUs: "📨 Yuborildi. Kerak boʻlsa, shu yerda javob beramiz.",
  language: "🌍 Tilni tanlang",
  languageSet: "✅ Til: Oʻzbekcha",
  teacherMade: (site: string) => `🧑‍🏫 Endi siz CeferMockʼda oʻqituvchisiz. Kirish: ${site}/login`,

  /* ---- 02 §8 ---- */
  paymentsSoon:
    "💳 Toʻlovlar tez orada ochiladi. ❓ Yordam → ✉️ Bizga yozish tugmasini bosing, sizni yozib qoʻyamiz.",
  chooseAbove: "👇 Iltimos, quyidagi tugmalardan birini tanlang.",
  payWaiting: (code: string) =>
    `📸 Toʻlov skrinshotingizni kutyapmiz. Uni shu yerga rasm qilib yuboring: 📎 → Rasm.\nBuyurtma kodi: <code>${code}</code>`,
  noBookingForPhoto:
    "📸 Toʻlov kutayotgan buyurtma yoʻq, shuning uchun bu rasmni qabul qila olmaymiz. Yozilish uchun 📝 Testga yozilish tugmasini bosing.",
  whichBooking: "📸 Bu toʻlov qaysi buyurtma uchun?",
  alreadyChecking: (code: string) =>
    `📩 <code>${code}</code> buyurtmangiz skrinshoti bizda bor, uni tekshiryapmiz. Shu yerga yozamiz.`,
  alreadyConfirmed: (code: string) =>
    `✅ <code>${code}</code> buyurtmangiz allaqachon tasdiqlangan. Boshqa hech narsa yuborish shart emas.`,
  bookingClosed: (code: string) =>
    `Bu buyurtma (<code>${code}</code>) yopilgan. Qaytadan yozilish uchun 📝 Testga yozilish tugmasini bosing.`,
  lateAfterExpiry:
    "⌛ Skrinshotingiz kelguncha bu buyurtmaning muddati tugagan edi. Uni markazga yubordik, shu yerga yozamiz.",
  tooBig: "📸 Bu fayl juda katta. Skrinshotni fayl emas, rasm qilib yuboring (📎 → Rasm).",
  writeText: "✉️ Iltimos, savolingizni matn bilan, bitta xabarda yozing.",
  oldButton: "Bu xabar eskirgan. Iltimos, eng oxirgisidan foydalaning.",
  cantCancel: "Bu buyurtmani endi bekor qilib boʻlmaydi.",
  slotFull: "😕 Bu vaqtda joy hozirgina tugadi. Iltimos, boshqasini tanlang.",
  oneAtATime: "📅 Sizda bu vaqtda buyurtma bor. Iltimos, boshqa vaqtni tanlang.",
  phoneSaved: "📱 Raqam saqlandi.",
  openBookingExists: (test: string, code: string) =>
    `💳 Toʻlov kutayotgan buyurtmangiz bor:\n<b>${test}</b> · <code>${code}</code>\n\nToʻlab, skrinshotni shu yerga yuboring yoki uni bekor qiling.`,
  showPayment: "💳 Toʻlov maʼlumotlari",
  cancelIt: "✖️ Bekor qilish",
  bookAnother: "📝 Boshqa testga yozilish",
  bookAgain: "📝 Qaytadan yozilish",
  openWebsite: "🌐 Saytni ochish",
  allOnWebsite: "🌐 Barcha testlarim saytda",
  payButton: (code: string) => `💳 Toʻlash · ${code}`,
  openTestFor: (test: string) => `▶️ Testni ochish · ${test}`,
  seeResultFor: (test: string) => `📊 Natijamni koʻrish · ${test}`,
  loginDoneWebsite: "✅ Kirdingiz. Saytga qayting — u oʻzi davom etadi.",
  loginDoneCentre: "✅ Kirdingiz. Markazdagi kompyuterga qarang — u oʻzi davom etadi.",
  confirmedDesk: (test: string) =>
    `✅ <b>Siz kassada roʻyxatga olindingiz.</b>\n📝 ${test}\n\nMarkazdagi kompyuterga QR kod orqali kiring.`,
  retryGivenCentre: (test: string) =>
    `🎁 Xushxabar: <b>${test}</b> uchun sizga yana bir imkoniyat berildi. Markazimizga keling va avvalgidek kompyuterda kiring.`,
};

export const BOT: Record<BotLang, BotDict> = { en, uz };

/** The very first message, before we know their language. Both languages at once. */
export const LANG_PICK = {
  text: "🇺🇿 Tilni tanlang\n🇬🇧 Choose your language",
  buttons: [[
    { text: "🇺🇿 Oʻzbekcha", data: "lang:uz" },
    { text: "🇬🇧 English", data: "lang:en" },
  ]],
};

/** setMyDescription / setMyShortDescription / setMyCommands, per language_code. */
export const PROFILE: Record<BotLang, { description: string; short: string; commands: { command: string; description: string }[] }> = {
  uz: {
    description:
      "CeferMock — haqiqiy Multilevel CEFR formatidagi mock imtihonlar.\n\n📝 Testga yozilish: onlayn yoki markazimizda\n💳 Toʻlov va tasdiqlash shu yerda\n📊 Natijalar Telegramʼga keladi\n\nBoshlash uchun Start ni bosing.",
    short: "Multilevel mock imtihonlar. Yozilish, toʻlov va natijalar — shu yerda.",
    commands: [
      { command: "start", description: "Bosh menyu" },
      { command: "book", description: "Testga yozilish" },
      { command: "mytests", description: "Mening testlarim" },
      { command: "help", description: "Yordam" },
      { command: "language", description: "Tilni oʻzgartirish" },
    ],
  },
  en: {
    description:
      "CeferMock — mock exams in the real Multilevel CEFR format.\n\n📝 Book a test: online or at our centre\n💳 Pay and get confirmed here\n📊 Results come to Telegram\n\nPress Start to begin.",
    short: "Multilevel mock exams. Book, pay and get results — all here.",
    commands: [
      { command: "start", description: "Main menu" },
      { command: "book", description: "Book a test" },
      { command: "mytests", description: "My tests" },
      { command: "help", description: "Help" },
      { command: "language", description: "Change language" },
    ],
  },
};
