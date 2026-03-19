// Коэффициент начисления баллов: 1000 тг = 5 баллов (0.5%)
const POINTS_RATE = 0.005;

// Уровни и их бонусы
const LEVELS = {
  bronze: { name: '🥉 Бронза',  minSpent: 0,      bonus: 0  },
  silver: { name: '🥈 Серебро', minSpent: 150000,  bonus: 5  },
  gold:   { name: '🥇 Золото',  minSpent: 500000,  bonus: 10 },
};

// Рассчитать баллы с суммы заказа
function calcPoints(amount, level = 'bronze') {
  const base = Math.floor(amount * POINTS_RATE);
  const bonus = LEVELS[level]?.bonus || 0;
  const bonusPoints = Math.floor(base * bonus / 100);
  return base + bonusPoints;
}

// Получить следующий уровень
function getNextLevel(totalSpent) {
  if (totalSpent >= 500000) return null; // уже максимум
  if (totalSpent >= 150000) return { name: '🥇 Золото', need: 500000 - totalSpent };
  return { name: '🥈 Серебро', need: 150000 - totalSpent };
}

// Форматировать сумму
function fmt(num) {
  return num.toLocaleString('ru-RU');
}

// Сообщение с балансом
function balanceMessage(user) {
  const level = LEVELS[user.level];
  const next = getNextLevel(user.total_spent);
  const nextMsg = next
    ? `\n📈 До уровня ${next.name}: ещё ${fmt(next.need)} тг`
    : '\n🏆 Максимальный уровень достигнут!';

  return `
━━━━━━━━━━━━━━━
💎 *MJ MEBEL — Ваш баланс*
━━━━━━━━━━━━━━━
👤 ${user.name}
⭐ Статус: ${level.name}
💰 Баллы: *${fmt(user.points)} баллов*
🛒 Потрачено всего: ${fmt(user.total_spent)} тг${nextMsg}
━━━━━━━━━━━━━━━
1 балл = 1 тг скидки
  `.trim();
}

// Сообщение после начисления
function creditMessage(user, earned, orderAmount) {
  return `
✅ *Баллы начислены!*

🛒 Заказ: ${fmt(orderAmount)} тг
➕ Начислено: *+${fmt(earned)} баллов*
💰 Итого баллов: *${fmt(user.points)}*
⭐ Статус: ${LEVELS[user.level].name}

Баллами можно оплатить до 30% следующего заказа.
  `.trim();
}

// Сообщение после списания
function debitMessage(user, spent) {
  return `
✅ *Баллы списаны!*

➖ Использовано: *${fmt(spent)} баллов*
💰 Остаток: *${fmt(user.points)} баллов*

Скидка составила ${fmt(spent)} тг. Спасибо за покупку! 🛋️
  `.trim();
}

// Сообщение истории
function historyMessage(transactions, userName) {
  if (!transactions.length) return '📭 История транзакций пуста.';

  const rows = transactions.map(t => {
    const sign = t.type === 'credit' ? '➕' : '➖';
    const date = t.created_at.slice(0, 10);
    return `${sign} ${t.points} баллов — ${t.description} (${date})`;
  }).join('\n');

  return `📋 *История баллов — ${userName}*\n\n${rows}`;
}

// Меню помощи
function helpMessage() {
  return `
🛋️ *MJ MEBEL — Программа лояльности*
━━━━━━━━━━━━━━━
Доступные команды:

💰 *баланс* — узнать количество баллов
📋 *история* — последние 5 операций
ℹ️ *помощь* — это меню

━━━━━━━━━━━━━━━
*Уровни клиентов:*
🥉 Бронза — начальный уровень
🥈 Серебро — от 150 000 тг (бонус +5%)
🥇 Золото — от 500 000 тг (бонус +10%)

За каждые 1 000 тг заказа → 5 баллов
1 балл = 1 тг скидки
  `.trim();
}

module.exports = { calcPoints, balanceMessage, creditMessage, debitMessage, historyMessage, helpMessage, fmt };
