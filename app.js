const chat = document.querySelector("#chat");
const field = document.querySelector("#message");
const sendButton = document.querySelector("#send");
const micButton = document.querySelector("#mic");
const notice = document.querySelector("#notice");
const connection = document.querySelector("#connection");
const history = [];

function addMessage(role, text) {
  const row = document.createElement("div");
  row.className = `message ${role}`;
  if (role === "assistant") {
    const avatar = document.createElement("div");
    avatar.className = "avatar";
    avatar.textContent = "M";
    row.append(avatar);
  }
  const bubble = document.createElement("div");
  bubble.className = "bubble";
  bubble.textContent = text;
  row.append(bubble);
  chat.append(row);
  chat.scrollTop = chat.scrollHeight;
}

async function checkServer() {
  try {
    const r = await fetch("/api/health");
    const data = await r.json();
    connection.textContent = data.aiConfigured ? "AI ONLINE" : "SET UP AI KEY";
  } catch {
    connection.textContent = "OFFLINE";
  }
}
checkServer();

function speak(text) {
  if (!("speechSynthesis" in window)) return;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = "en-IN";
  utterance.rate = 1;
  window.speechSynthesis.speak(utterance);
}

async function sendMessage(value = field.value) {
  const text = value.trim();
  if (!text) return;
  field.value = "";
  addMessage("user", text);
  const prior = history.slice(-10);
  history.push({ role: "user", content: text });
  sendButton.disabled = true;
  notice.textContent = "MARTIN is thinking...";
  try {
    const response = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message: text, history: prior })
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Request failed");
    addMessage("assistant", data.reply);
    history.push({ role: "assistant", content: data.reply });
    speak(data.reply);
    notice.textContent = "Ready";
  } catch (error) {
    const msg = error.message || "Could not connect. Try again.";
    addMessage("assistant", msg);
    notice.textContent = "Connection issue";
  } finally {
    sendButton.disabled = false;
  }
}
sendButton.addEventListener("click", () => sendMessage());
field.addEventListener("keydown", e => {
  if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); sendMessage(); }
});
document.querySelectorAll("[data-prompt]").forEach(button => {
  button.addEventListener("click", () => sendMessage(button.dataset.prompt));
});

// Web Speech recognition is not consistently available in iOS browsers.
// If unavailable, use the iPhone keyboard's built-in dictation microphone.
const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
if (SpeechRecognition) {
  const recognition = new SpeechRecognition();
  recognition.lang = "en-IN";
  recognition.interimResults = false;
  recognition.maxAlternatives = 1;
  micButton.addEventListener("click", () => {
    try { recognition.start(); notice.textContent = "Listening..."; }
    catch { notice.textContent = "Voice capture is already active."; }
  });
  recognition.onresult = event => {
    field.value = event.results[0][0].transcript;
    sendMessage();
  };
  recognition.onerror = () => { notice.textContent = "Voice input unavailable. Try keyboard dictation."; };
  recognition.onend = () => { if (notice.textContent === "Listening...") notice.textContent = "Ready"; };
} else {
  micButton.addEventListener("click", () => {
    field.focus();
    notice.textContent = "Tap the microphone on your iPhone keyboard to dictate.";
  });
}
