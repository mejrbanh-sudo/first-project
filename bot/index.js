const { Client, LocalAuth } = require('whatsapp-web.js');
const qrcode = require('qrcode-terminal');
const db = require('./db');
const loyalty = require('./loyalty');

// Номер администратора (замени на свой, формат: 77054901431)
const ADMIN_PHONE = '77054901431';

const client = new Client({
  authStrategy: new LocalAuth(),
  puppeteer: { args: ['--no-sandbox', '--disable-setuid-sandbox'] }
});

// Показать QR-код для входа
client.on('qr', qr => {
  console.log('\n📱 Отсканируй QR-код в WhatsApp → Связанные устройства:\n');
  qrcode.generate(qr, { small: true });
});

client.on('ready', () => {
  console.log('✅ Бот запущен и готов к работе!');
});

client.on('message', async msg => {
  const phone = msg.from.replace('@c.us', '').replace(/\D/g, '');
  const text = msg.body.trim().toLowerCase();
  const isAdmin = phone === ADMIN_PHONE;

  // Получаем или создаём пользователя
  const contact = await msg.getContact();
  const name = contact.pushname || 'Клиент';
  const user = db.getOrCreateUser(phone, name);

  // ── КОМАНДЫ ДЛЯ ВСЕХ КЛИЕНТОВ ──────────────────────────

  if (text === 'баланс' || text === '/баланс') {
    msg.reply(loyalty.balanceMessage(user));
    return;
  }

  if (text === 'история' || text === '/история') {
    const history = db.getHistory(phone);
    msg.reply(loyalty.historyMessage(history, user.name));
    return;
  }

  if (text === 'помощь' || text === '/помощь' || text === 'привет' || text === 'start') {
    msg.reply(loyalty.helpMessage());
    return;
  }

  // ── КОМАНДЫ ТОЛЬКО ДЛЯ АДМИНА ──────────────────────────

  if (!isAdmin) return;

  // Начислить баллы: "начислить 77001234567 50000"
  // (номер телефона клиента и сумма заказа)
  if (text.startsWith('начислить')) {
    const parts = msg.body.trim().split(' ');
    if (parts.length < 3) {
      msg.reply('❌ Формат: начислить [номер] [сумма]\nПример: начислить 77001234567 50000');
      return;
    }

    const clientPhone = parts[1].replace(/\D/g, '');
    const amount = parseInt(parts[2]);

    if (isNaN(amount) || amount <= 0) {
      msg.reply('❌ Укажите корректную сумму заказа.');
      return;
    }

    const clientUser = db.getOrCreateUser(clientPhone);
    const earned = loyalty.calcPoints(amount, clientUser.level);
    db.updateLevel(clientPhone, amount);
    const updated = db.addPoints(clientPhone, earned, `Заказ на ${loyalty.fmt(amount)} тг`);

    msg.reply(`✅ Клиенту ${clientPhone} начислено ${earned} баллов за заказ ${loyalty.fmt(amount)} тг.\nИтого баллов: ${updated.points}`);

    // Уведомить клиента
    try {
      await client.sendMessage(`${clientPhone}@c.us`, loyalty.creditMessage(updated, earned, amount));
    } catch {
      msg.reply('⚠️ Не удалось отправить уведомление клиенту.');
    }
    return;
  }

  // Списать баллы: "списать 77001234567 200"
  if (text.startsWith('списать')) {
    const parts = msg.body.trim().split(' ');
    if (parts.length < 3) {
      msg.reply('❌ Формат: списать [номер] [баллы]\nПример: списать 77001234567 200');
      return;
    }

    const clientPhone = parts[1].replace(/\D/g, '');
    const points = parseInt(parts[2]);

    if (isNaN(points) || points <= 0) {
      msg.reply('❌ Укажите корректное количество баллов.');
      return;
    }

    const updated = db.spendPoints(clientPhone, points, 'Списание скидки');
    if (!updated) {
      msg.reply(`❌ У клиента ${clientPhone} недостаточно баллов.`);
      return;
    }

    msg.reply(`✅ Списано ${points} баллов у клиента ${clientPhone}.\nОстаток: ${updated.points} баллов.`);

    try {
      await client.sendMessage(`${clientPhone}@c.us`, loyalty.debitMessage(updated, points));
    } catch {
      msg.reply('⚠️ Не удалось отправить уведомление клиенту.');
    }
    return;
  }

  // Все клиенты: "клиенты"
  if (text === 'клиенты') {
    const users = db.getAllUsers();
    if (!users.length) {
      msg.reply('📭 Нет зарегистрированных клиентов.');
      return;
    }
    const list = users.slice(0, 10).map((u, i) =>
      `${i + 1}. ${u.name} (${u.phone}) — ${loyalty.fmt(u.points)} баллов [${u.level}]`
    ).join('\n');
    msg.reply(`👥 *Клиенты (топ 10)*\n\n${list}`);
    return;
  }

  // Помощь для админа
  if (text === 'админ' || text === '/админ') {
    msg.reply(`
🔧 *Команды администратора*
━━━━━━━━━━━━━━━
➕ начислить [номер] [сумма]
➖ списать [номер] [баллы]
👥 клиенты — список всех клиентов
━━━━━━━━━━━━━━━
Пример:
начислить 77001234567 75000
списать 77001234567 150
    `.trim());
  }
});

client.initialize();
