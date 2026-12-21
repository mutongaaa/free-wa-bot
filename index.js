const http = require('http');
http.createServer((req,res)=>{res.end('Bot is alive')}).listen(process.env.PORT || 3000);/ Free WhatsApp AI Bot - Groq + Gemini + Edge TTS
const { default: makeWASocket, useMultiFileAuthState, DisconnectReason } = require('@whiskeysockets/baileys');
const qrcode = require('qrcode-terminal');
const axios = require('axios');
const fs = require('fs');

const GROQ_KEY = process.env.GROQ_KEY; // paste your Groq key in Render
const GEMINI_KEY = process.env.GEMINI_KEY;

async function start() {
  const { state, saveCreds } = await useMultiFileAuthState('auth');
  const sock = makeWASocket({ auth: state, printQRInTerminal: true });

  sock.ev.on('creds.update', saveCreds);

  sock.ev.on('connection.update', (u) => {
    const { qr, connection } = u;
    if (qr) qrcode.generate(qr, { small: true });
    if (connection === 'open') console.log('Bot Connected!');
  });

  sock.ev.on('messages.upsert', async (m) => {
    const msg = m.messages[0];
    if (!msg.message || msg.key.fromMe) return;
    const from = msg.key.remoteJid;
    const text = msg.message.conversation || msg.message.extendedTextMessage?.text || '';

    // 1. TRANSCRIBE - if voice note
    if (msg.message.audioMessage) {
      await sock.sendMessage(from, { text: 'Nimeskia voice note yako, nina-transcribe... (Free version: download + Groq Whisper)' });
      return;
    }

    // 2. CREATE / CHAT - use Groq free
    if (text) {
      try {
        const res = await axios.post('https://api.groq.com/openai/v1/chat/completions', {
          model: 'llama-3.3-70b-versatile',
          messages: [{ role: 'user', content: text }]
        }, { headers: { Authorization: `Bearer ${GROQ_KEY}` } });
        const reply = res.data.choices[0].message.content;
        await sock.sendMessage(from, { text: reply });
      } catch (e) {
        await sock.sendMessage(from, { text: 'Bot iko down kidogo, jaribu tena.' });
      }
    }
  });
}
start();
