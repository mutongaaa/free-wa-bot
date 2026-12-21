const http = require('http');
http.createServer((req,res)=>{res.end('Bot is alive')}).listen(process.env.PORT || 3000);
const { default: makeWASocket, useMultiFileAuthState, DisconnectReason } = require('@whiskeysockets/baileys');
const pino = require('pino');
const Groq = require('groq-sdk');
const { GoogleGenerativeAI } = require('@google/generative-ai');
const groq = new Groq({ apiKey: process.env.GROQ_KEY });
const genAI = new GoogleGenerativeAI(process.env.GEMINI_KEY);

async function start() {
  const { state, saveCreds } = await useMultiFileAuthState('auth');
  const sock = makeWASocket({ auth: state, logger: pino({ level: 'silent' }), printQRInTerminal: true });
  sock.ev.on('creds.update', saveCreds);
  sock.ev.on('connection.update', (u) => {
    if (u.connection === 'close') {
      const shouldReconnect = u.lastDisconnect?.error?.output?.statusCode !== DisconnectReason.loggedOut;
      if (shouldReconnect) start();
    }
  });
  sock.ev.on('messages.upsert', async (m) => {
    try {
      const msg = m.messages[0];
      if (!msg.message || msg.key.fromMe) return;
      const text = msg.message.conversation || msg.message.extendedTextMessage?.text || '';
      if (!text) return;
      const lower = text.toLowerCase();
      const from = msg.key.remoteJid;
      let reply = '';
      if (lower.startsWith('.song ')) {
        const q = text.slice(6);
        reply = 'Searching song: ' + q + '... (song feature coming, type .help)';
      } else if (lower === '.help' || lower === 'hi' || lower === 'hello') {
        reply = 'Hi! I am your bot.\nType:\n.song [name] - search song\n.ai [question] - ask AI\n.sticker - make sticker';
      } else if (lower.startsWith('.ai ')) {
        const q = text.slice(4);
        try {
          const c = await groq.chat.completions.create({ messages: [{ role: 'user', content: q }], model: 'llama-3.1-8b-instant' });
          reply = c.choices[0].message.content;
        } catch(e) {
          const model = genAI.getGenerativeModel({ model: 'gemini-1.5-flash' });
          const r = await model.generateContent(q);
          reply = r.response.text();
        }
      } else return;
      await sock.sendMessage(from, { text: reply }, { quoted: msg });
    } catch(e) { console.log('msg error', e.message); }
  });
}
start();
