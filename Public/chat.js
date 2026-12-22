const socket = io();

const id = new URLSearchParams(location.search).get("id");
const $ = (x) => document.getElementById(x);

let closed = false;

function add(message) {
  const div = document.createElement("div");
  div.className = "bubble " + (message.sender === "customer" ? "mine" : "theirs");
  div.textContent = message.body;

  $("messages").append(div);
  $("messages").scrollTop = $("messages").scrollHeight;
}

async function init() {
  if (!id) {
    $("messages").textContent = "Invalid chat link.";
    return;
  }

  const response = await fetch(
    "/api/customer/" + encodeURIComponent(id) + "/messages"
  );

  if (!response.ok) {
    $("messages").textContent = "This chat link is invalid.";
    return;
  }

  const data = await response.json();

  data.messages.forEach(add);

  if (data.status === "closed") {
    closeChat();
  }

  socket.emit("join_chat", {
    chatId: id,
    role: "customer"
  });
}

socket.on("new_message", (message) => {
  if (message.chat_id === id) {
    add(message);
  }
});

socket.on("chat_status", (data) => {
  if (data.chatId === id && data.status === "closed") {
    closeChat();
  }
});

function closeChat() {
  closed = true;
  $("message").disabled = true;
  $("message").placeholder = "This conversation has been closed";
  $("sendForm").querySelector("button").disabled = true;
}

$("sendForm").onsubmit = (event) => {
  event.preventDefault();

  const body = $("message").value.trim();

  if (!body || closed) return;

  socket.emit("send_message", {
    chatId: id,
    body
  });

  $("message").value = "";
};

init();
