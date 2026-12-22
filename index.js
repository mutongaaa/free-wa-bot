const { default: makeWASocket, useMultiFileAuthState } = require('@whiskeysockets/baileys');
const pino = require('pino');
const { GoogleGenerativeAI } = require('@google/generative-ai');
const fs = require('fs');

const genAI = new GoogleGenerativeAI('PASTE_YOUR_GEMINI_KEY_HERE');
const model = genAI.getGenerativeModel({ model: 'gemini-1.5-flash' });

let autoAI = false;
let autoReply = false;
let startTime = Date.now();

async function askGemini(text) {
  try {
    const result = await model.generateContent(`Reply short and friendly in Sheng/English. Question: ${text}`);
    return result.response.text();
  } catch (e) {
    return 'Niko busy kidogo, nitakureply soon ❤️';
  }
}

const jokes = [
  "Mbona simu ilienda kwa daktari? Ilikuwa na virus 😂",
  "Mwalimu: Kwanini umechelewa? Mwanafunzi: Nilitumia njia ya mkato, ikawa ndefu 😂",
  "Kenya ni place mtu anasema 'nakuja' na bado yuko bafuni 😂"
];
const quotes = [
  "Usikate tamaa, kila siku ni chance mpya.",
  "Discipline beats motivation.",
  "Small steps every day = big win."
];

async function start() {
  const { state, saveCreds } = await useMultiFileAuthState('auth');
  const sock = makeWASocket({ auth: state, printQRInTerminal: true, logger: pino({ level: 'silent' }) });
  sock.ev.on('creds.update', saveCreds);

  sock.ev.on('messages.upsert', async ({ messages }) => {
    const m = messages[0];
    if (!m.message || m.key.fromMe) return;
    const from = m.key.remoteJid;
    const isGroup = from.endsWith('@g.us');
    const msg = m.message.conversation || m.message.extendedTextMessage?.text || m.message.imageMessage?.caption || m.message.videoMessage?.caption || '';
    if (!msg) return;
    const reply = (txt) => sock.sendMessage(from, { text: txt }, { quoted: m });
    const args = msg.split(' ').slice(1).join(' ');
    const sender = m.key.participant || from;

    // === 1. MENU ===
    if (msg === '.menu' || msg === '.help') return reply(
`*🤖 FULL BOT MENU*

*AI / AUTO*
.ai [swali] - Uliza AI
.auto on / .auto off - Washa/Zima Auto AI
.autoreply on / .autoreply off
.status - Angalia ON/OFF

*BOT INFO*
.ping - Bot iko hai?
.uptime - Bot ime-run muda gani?
.time - Saa sasa
.date - Tarehe leo
.owner - Mwenye bot
.about - Kuhusu bot

*FUN*
.joke - Joke
.quote - Motivation
.rps [rock/paper/scissors] - Cheza
.dice - Bahati
.8ball [swali] - Jibu bahati

*GROUP*
.tag - Tag kila mtu (admin only)
.groupinfo - Info ya group
.mygroup - Link ya group

*UTILS*
.calc [2+2] - Calculator
.reverse [neno] - Geuza neno
.count [neno] - Hesabu herufi
.upper [neno] - Herufi kubwa
.lower [neno] - Herufi ndogo
`);

    // === 2. STATUS / PING / UPTIME ===
    if (msg === '.status') return reply(`Auto AI: ${autoAI ? 'ON ✅' : 'OFF ❌'}\nAuto Reply: ${autoReply ? 'ON ✅' : 'OFF ❌'}`);
    if (msg === '.ping') return reply('Pong! Bot iko hai ✅ Speed: Fast');
    if (msg === '.uptime') {
      let s = Math.floor((Date.now() - startTime) / 1000);
      return reply(`Bot ime-run: ${Math.floor(s/3600)}h ${Math.floor((s%3600)/60)}m ${s%60}s`);
    }
    if (msg === '.time') return reply('Saa sasa: ' + new Date().toLocaleTimeString());
    if (msg === '.date') return reply('Leo ni: ' + new Date().toDateString());
    if (msg === '.owner') return reply('Mwenye bot: Wewe 😎 Bot yako hii.');
    if (msg === '.about') return reply('Mimi ni bot yako wa Auto AI. Niko hapa kukusaidia ukiwa busy studying.');

    // === 3. AUTO ON/OFF ===
    if (msg === '.auto on') { autoAI = true; return reply('Auto AI is ON ✅ I will answer people when you are busy'); }
    if (msg === '.auto off') { autoAI = false; return reply('Auto AI is OFF ❌ You will answer yourself now'); }
    if (msg === '.autoreply on') { autoReply = true; return reply('Auto Reply ON ✅'); }
    if (msg === '.autoreply off') { autoReply = false; return reply('Auto Reply OFF ❌'); }

    // === 4. AI ===
    if (msg.startsWith('.ai ')) return reply(await askGemini(args));

    // === 5. FUN ===
    if (msg === '.joke') return reply(jokes[Math.floor(Math.random()*jokes.length)]);
    if (msg === '.quote') return reply(quotes[Math.floor(Math.random()*quotes.length)]);
    if (msg === '.dice') return reply('🎲 Umeangusha: ' + (Math.floor(Math.random()*6)+1));
    if (msg.startsWith('.8ball ')) {
      const ans = ['Ndiyo ✅','Hapana ❌','Labda 🤔','Sema tena','100% Yes','Usijali, itakuwa sawa'];
      return reply('🎱 ' + ans[Math.floor(Math.random()*ans.length)]);
    }
    if (msg.startsWith('.rps ')) {
      const choices = ['rock','paper','scissors'];
      const bot = choices[Math.floor(Math.random()*3)];
      const you = args.toLowerCase();
      if (!choices.includes(you)) return reply('Tumia: .rps rock / paper / scissors');
      let res = you === bot ? 'Draw! 🤝' : (you==='rock'&&bot==='scissors'||you==='paper'&&bot==='rock'||you==='scissors'&&bot==='paper') ? 'Umeshinda! 🎉' : 'Nimekushinda! 😂';
      return reply(`Wewe: ${you}\nMimi: ${bot}\n${res}`);
    }

    // === 6. UTILS ===
    if (msg.startsWith('.calc ')) {
      try { return reply(`Jibu: ${eval(args)}`); } catch { return reply('Calc haikueleweka. Mfano: .calc 2+2'); }
    }
    if (msg.startsWith('.reverse ')) return reply(args.split('').reverse().join(''));
    if (msg.startsWith('.count ')) return reply(`Herufi: ${args.length}, Maneno: ${args.split(' ').length}`);
    if (msg.startsWith('.upper ')) return reply(args.toUpperCase());
    if (msg.startsWith('.lower ')) return reply(args.toLowerCase());

    // === 7. GROUP ===
    if (msg === '.groupinfo' && isGroup) {
      const meta = await sock.groupMetadata(from);
      return reply(`Group: ${meta.subject}\nMembers: ${meta.participants.length}\nCreated: ${new Date(meta.creation*1000).toDateString()}`);
