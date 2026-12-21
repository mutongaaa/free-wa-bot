const { default: makeWASocket, useMultiFileAuthState, DisconnectReason, downloadMediaMessage } = require('@whiskeysockets/baileys');
const express = require('express');
const pino = require('pino');
const app = express();
app.get('/', (req,res)=>res.send('free-wa-bot is live!'));
app.listen(process.env.PORT || 3000);

async function start(){
  const { state, saveCreds } = await useMultiFileAuthState('auth');
  const sock = makeWASocket({ auth: state, logger: pino({level:'silent'}), printQRInTerminal: false });
  sock.ev.on('creds.update', saveCreds);
  if(!sock.authState.creds.registered){
    setTimeout(async()=>{
      try{ const code = await sock.requestPairingCode('254799635644'); console.log('PAIRING CODE: ' + code); }catch(e){ console.log('Pairing error', e.message) }
    }, 3000);
  }
  sock.ev.on('connection.update', (u)=>{
    const { connection, lastDisconnect } = u;
    console.log('Connection:', connection);
    if(connection==='open') console.log('BOT CONNECTED!');
    if(connection==='close' && lastDisconnect?.error?.output?.statusCode !== DisconnectReason.loggedOut) start();
  });

  sock.ev.on('messages.upsert', async ({messages})=>{
    const m = messages[0];
    if(!m.message || m.key.fromMe) return;
    const from = m.key.remoteJid;
    const text = m.message.conversation || m.message.extendedTextMessage?.text || m.message.imageMessage?.caption || '';
    const lower = text.toLowerCase().trim();
    const reply = (t)=> sock.sendMessage(from, {text: t}, {quoted: m});

    // MENU
    if(lower==='.menu' || lower==='menu' || lower==='hi' || lower==='hello'){
      return reply(`🤖 *FREE WA BOT MENU* 🤖\n\n.menu - show this menu\n.sticker - reply to a photo with .sticker\n.song <name> - get song link\n.play <name> - get song link\n.ai <question> - ask AI\n.joke - random joke\n.quote - random quote\n.weather <town> - weather\n.time - current time\n.owner - owner info\n.alive - check bot\n.image <thing> - get image\n.ping - check bot\n\nSend any command!`);
    }
    if(lower==='ping' || lower==='.ping') return reply('Pong! Bot is working ✅');
    if(lower==='.alive' || lower==='alive') return reply('✅ Bot is ALIVE and online!');
    if(lower==='.owner' || lower==='owner') return reply('👑 Owner: +254799635644\nBot made with love ❤️');
    if(lower==='.time' || lower==='time'){
      const d = new Date().toLocaleString('en-KE',{timeZone:'Africa/Nairobi'});
      return reply('🕒 Time in Kenya: ' + d);
    }
    // JOKE
    if(lower==='.joke' || lower==='joke'){
      try{ const r = await fetch('https://official-joke-api.appspot.com/random_joke'); const j = await r.json(); return reply(`😂 *${j.setup}*\n${j.punchline}`); }catch{ return reply('Why did the chicken cross the road? To get to the other side! 😂'); }
    }
    // QUOTE
    if(lower==='.quote' || lower==='quote'){
      try{ const r = await fetch('https://api.quotable.io/random'); const j = await r.json(); return reply(`✨ "${j.content}"\n- ${j.author}`); }catch{ return reply('✨ "Believe you can and you are halfway there." - Theodore Roosevelt'); }
    }
    // WEATHER
    if(lower.startsWith('.weather')){
      const town = text.slice(9).trim() || 'Nairobi';
      try{ const r = await fetch(`https://wttr.in/${encodeURIComponent(town)}?format=j1`); const j = await r.json(); const c = j.current_condition[0]; return reply(`🌤️ *Weather in ${town}*\nTemp: ${c.temp_C}°C\nFeels: ${c.FeelsLikeC}°C\n${c.weatherDesc[0].value}\nHumidity: ${c.humidity}%`); }catch{ return reply('Could not get weather. Try again.'); }
    }
    // IMAGE
    if(lower.startsWith('.image')){
      const q = text.slice(7).trim() || 'cat';
      return sock.sendMessage(from, {image:{url:`https://source.unsplash.com/featured/?${encodeURIComponent(q)}`}, caption:`🖼️ Image for: ${q}`}, {quoted:m});
    }
    // SONG / PLAY
    if(lower.startsWith('.song') || lower.startsWith('.play')){
      const q = text.split(' ').slice(1).join(' ') || 'Kenya music';
      return reply(`🎵 *Song: ${q}*\nListen here:\nhttps://www.youtube.com/results?search_query=${encodeURIComponent(q)}\n\nReply with .play <name> to search another.`);
    }
    // AI
    if(lower.startsWith('.ai')){
      const q = text.slice(4).trim();
      if(!q) return reply('Ask me something! Example: .ai what is love?');
      try{ const r = await fetch(`https://text.pollinations.ai/${encodeURIComponent(q)}`); const ans = await r.text(); return reply('🤖 *AI:* \n' + ans.slice(0,1500)); }catch{ return reply('AI is busy, try again.'); }
    }
    // STICKER - reply to photo with .sticker
    if(lower==='.sticker'){
      const quoted = m.message.extendedTextMessage?.contextInfo?.quotedMessage;
      if(quoted?.imageMessage){
        try{
          const buffer = await downloadMediaMessage({message:{imageMessage:quoted.imageMessage}, key:m.key}, 'buffer', {});
          return sock.sendMessage(from, {sticker: buffer}, {quoted:m});
        }catch{ return reply('Could not make sticker. Try again.'); }
      }
      return reply('Reply to a photo with .sticker to make it a sticker!');
    }
    // If user sends photo with caption .sticker
    if(m.message.imageMessage && lower.includes('.sticker')){
      try{ const buffer = await downloadMediaMessage(m, 'buffer', {}); return sock.sendMessage(from, {sticker: buffer}, {quoted:m}); }catch{}
    }
  });
}
start();
