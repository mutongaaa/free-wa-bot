const { default: makeWASocket, useMultiFileAuthState, DisconnectReason } = require('@whiskeysockets/baileys');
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
      try{
        const code = await sock.requestPairingCode('254799635644');
        console.log('PAIRING CODE: ' + code);
        console.log('PAIRING CODE: ' + code);
      }catch(e){ console.log('Pairing error', e.message) }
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
    const text = m.message.conversation || m.message.extendedTextMessage?.text || '';
    const from = m.key.remoteJid;
    if(text.toLowerCase()==='hi' || text.toLowerCase()==='hello'){
      await sock.sendMessage(from, {text: 'Hello! I am your free WhatsApp bot 🤖'});
    }
    if(text.toLowerCase()==='ping'){
      await sock.sendMessage(from, {text: 'Pong! Bot is working ✅'});
    }
  });
}
start();
