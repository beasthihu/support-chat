
const socket = io();

let password = "";
let selected = null;

const $ = id => document.getElementById(id);

async function api(url, opts = {}) {
  const response = await fetch(url, {
    ...opts,
    headers: {
      "Content-Type": "application/json",
      "x-admin-password": password,
      ...opts.headers
    }
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error || "Request failed");
  }

  return response.json();
}

$("login").onclick = async () => {
  password = $("password").value;

  try {
    await loadChats();
    $("create").disabled = false;
    $("notice").textContent = "Dashboard connected.";
  } catch (error) {
    $("notice").textContent = "Login failed. Check your password.";
    password = "";
  }
};

$("create").onclick = async () => {
  try {
    const chat = await api("/api/chats", {
      method: "POST",
      body: "{}"
    });

    $("link").value = chat.url;
    $("newlink").classList.remove("hidden");

    await loadChats();
  } catch (error) {
    $("notice").textContent = error.message;
  }
};

$("copy").onclick = async () => {
  await navigator.clipboard.writeText($("link").value);

  $("copy").textContent = "Copied";

  setTimeout(() => {
    $("copy").textContent = "Copy";
  }, 1500);
};

async function loadChats() {
  const chats = await api("/api/chats");

  $("chats").innerHTML = "";

  chats.forEach(chat => {
    const item = document.createElement("div");

    item.className = "chatitem" +
      (selected === chat.id ? " active" : "");

    item.innerHTML = `
      <b>Customer · ${chat.id.slice(0, 7)}</b>
      <small>${chat.status} · ${chat.message_count} messages</small>
      <small></small>
    `;

    item.querySelectorAll("small")[1].textContent =
      chat.last_message || "No messages yet";

    item.onclick = () => openChat(chat.id, chat.status);

    $("chats").append(item);
  });
}

async function openChat(id, status) {
  selected = id;

  $("selectedTitle").textContent =
    "Customer · " + id.slice(0, 7) +
    (status === "closed" ? " (Closed)" : "");

  $("reply").disabled = status !== "open";
  $("send").disabled = status !== "open";

  const messages = await api(
    `/api/chats/${id}/messages`
  );

  render(messages);

  socket.emit("join_chat", {
    chatId: id,
    role: "agent",
    password: password
  });

  await loadChats();
}

function render(messages) {
  $("messages").innerHTML = "";

  messages.forEach(addMessage);
}

function addMessage(message) {
  if (message.chat_id && message.chat_id !== selected) {
    return;
  }

  const bubble = document.createElement("div");

   bubble.className = "bubble " + (message.sender === "agent" ? "mine" : "theirs");
  bubble.textContent = message.body;

  const label = document.createElement("small");

  label.textContent =
    message.sender === "agent" ? "You" : "Customer";

  bubble.append(label);

  $("messages").append(bubble);

  $("messages").scrollTop =
    $("messages").scrollHeight;
}

socket.on("new_message", message => {
  if (message.chat_id === selected) {
    addMessage(message);
  }

  loadChats().catch(() => {});
});

$("replyForm").onsubmit = event => {
  event.preventDefault();

  const body = $("reply").value.trim();

  if (!body || !selected) return;

  socket.emit("send_message", {
    chatId: selected,
    body: body
  });

  $("reply").value = "";
};

setInterval(() => {
  if (password) {
    loadChats().catch(() => {});
  }
}, 10000);
