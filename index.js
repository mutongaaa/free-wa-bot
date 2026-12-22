let autoAI = false;

// Turn ON / OFF
if (msg === '.auto on') {
  autoAI = true;
  return reply('Auto AI is ON ✅ I will answer people when you are busy');
}

if (msg === '.auto off') {
  autoAI = false;
  return reply('Auto AI is OFF ❌ You will answer yourself now');
}

// If Auto is ON and it's not a command, AI answers
if (autoAI && !msg.startsWith('.')) {
  const aiAnswer = await askGemini(msg);
  return reply(aiAnswer);
}
