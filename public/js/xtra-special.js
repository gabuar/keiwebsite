const lettersMount = document.querySelector("#xtra-list");
const status = document.querySelector("#xtra-status");
const editor = document.querySelector("#editor");
const editorForm = document.querySelector("#editor-form");
const editorMessage = document.querySelector("#editor-message");
const visibleAtInput = document.querySelector("#xtra-visible-at");
const mediaInput = document.querySelector("#xtra-files");
const mediaList = document.querySelector("#editor-media");
const canvas = document.querySelector("#paint-canvas");
const context = canvas.getContext("2d");

const defaultTitle = "A little something for you";
let letters = [];
let editingLetter = null;
let isAdmin = false;
let editMedia = [];
let pendingMedia = [];
let drawingChanged = false;
let drawingCleared = false;
let isDrawing = false;
let erasing = false;

function renderMedia(item) {
  const media = el("div", { class: "xtra-media" });
  media.replaceChildren(...(item.media || []).map((asset) => {
    if (asset.type === "video") {
      const video = el("video", {
        controls: "",
        preload: "metadata",
        playsinline: "",
      });
      video.src = asset.url;
      return video;
    }

    const image = el("img", { alt: "A photo included with the special letter" });
    image.src = asset.url;
    return image;
  }));
  return media;
}

function renderLetter(item) {
  const entry = el("article", { class: "xtra-entry" });
  const stage = el("section", { class: "xtra-stage", "aria-label": `Letter: ${item.title}` });
  const envelope = el("button", {
    class: "xtra-envelope",
    type: "button",
    "aria-label": `Open ${item.title}`,
    "aria-expanded": "false",
  },
  el("span", { class: "envelope-letter", "aria-hidden": "true" }),
  el("span", { class: "envelope-flap", "aria-hidden": "true" }),
  el("span", { class: "envelope-front", "aria-hidden": "true" }),
  el("span", { class: "envelope-heart", "aria-hidden": "true", text: "♥" }));
  const hint = el("p", { class: "envelope-hint", text: "Click to open" });
  const letter = el("section", { class: "xtra-letter", hidden: "", "aria-live": "polite" });
  const paper = el("article", { class: "xtra-paper" },
    el("p", { class: "eyebrow", text: "With love" }),
    el("h2", { text: item.title || defaultTitle }),
    el("div", { class: "xtra-letter-body", text: item.body || "" }),
    renderMedia(item)
  );

  if (isAdmin) {
    const visibleAt = item.visibleAt ? new Date(item.visibleAt) : null;
    paper.append(el("p", {
      class: "xtra-schedule",
      text: visibleAt && visibleAt > new Date()
        ? `Scheduled for ${visibleAt.toLocaleString()}`
        : "Visible to viewers now",
    }));
  }

  if (item.drawing) {
    const drawing = el("figure", { class: "xtra-drawing" },
      el("img", { src: item.drawing.url, alt: "A drawing made especially for you" }),
      el("figcaption", { text: "A little drawing, made with love." })
    );
    paper.append(drawing);
  }

  const close = el("button", { class: "btn btn-ghost", type: "button", text: "Close letter" });
  const actions = el("div", { class: "xtra-actions" }, close);
  if (isAdmin) {
    const edit = el("button", { class: "btn", type: "button", text: "Edit letter" });
    edit.addEventListener("click", () => openEditor(item));
    actions.append(edit);
  }
  letter.append(paper, actions);
  stage.append(envelope, hint);
  entry.append(stage, letter);

  envelope.addEventListener("click", () => {
    if (envelope.classList.contains("is-open")) return;
    envelope.classList.add("is-open");
    envelope.setAttribute("aria-expanded", "true");
    envelope.setAttribute("aria-label", `${item.title} opened`);
    hint.hidden = true;
    window.setTimeout(() => { letter.hidden = false; }, 420);
  });

  close.addEventListener("click", () => {
    letter.hidden = true;
    envelope.classList.remove("is-open");
    envelope.setAttribute("aria-expanded", "false");
    envelope.setAttribute("aria-label", `Open ${item.title}`);
    hint.hidden = false;
    window.scrollTo({ top: 0, behavior: "smooth" });
  });

  return entry;
}

function renderLetters() {
  lettersMount.replaceChildren(...letters.map(renderLetter));
  status.hidden = letters.length > 0;
  if (!letters.length) {
    status.textContent = isAdmin
      ? "No Xtra Special letters yet. Create one to get started."
      : "No Xtra Special letters are available yet. Check back later.";
  }
}

function showEditorMessage(text, success = false) {
  editorMessage.textContent = text;
  editorMessage.classList.toggle("success", success);
}

function toLocalInput(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
  return date.toISOString().slice(0, 16);
}

function resetDrawing(drawing) {
  context.clearRect(0, 0, canvas.width, canvas.height);
  drawingChanged = false;
  drawingCleared = false;

  if (!drawing) return;
  const image = new Image();
  image.crossOrigin = "anonymous";
  image.onload = () => context.drawImage(image, 0, 0, canvas.width, canvas.height);
  image.src = drawing.url;
}

function openEditor(item = null) {
  editingLetter = item;
  editor.hidden = false;
  document.querySelector("#xtra-title").value = item ? item.title : "";
  document.querySelector("#xtra-body").value = item ? item.body : "";
  visibleAtInput.value = item && item.visibleAt ? toLocalInput(item.visibleAt) : "";
  document.querySelector("#editor-title").textContent = item
    ? "Edit Xtra Special letter"
    : "Create a new Xtra Special letter";
  document.querySelector("#save-letter").textContent = item ? "Save changes" : "Create letter";
  editMedia = item ? [...item.media] : [];
  pendingMedia = [];
  mediaInput.value = "";
  showEditorMessage("");
  renderEditorMedia();
  resetDrawing(item && item.drawing);
  editor.scrollIntoView({ behavior: "smooth", block: "start" });
}

function renderEditorMedia() {
  mediaList.replaceChildren();
  editMedia.forEach((asset, index) => {
    const remove = el("button", { class: "mini danger", type: "button", text: "Remove" });
    remove.addEventListener("click", () => {
      editMedia.splice(index, 1);
      renderEditorMedia();
    });
    mediaList.append(el("div", { class: "xtra-media-item" },
      el("span", { text: `${asset.type === "video" ? "Video" : "Image"} ${index + 1}` }),
      remove
    ));
  });

  pendingMedia.forEach((file, index) => {
    const remove = el("button", { class: "mini danger", type: "button", text: "Remove" });
    remove.addEventListener("click", () => {
      pendingMedia.splice(index, 1);
      renderEditorMedia();
    });
    mediaList.append(el("div", { class: "xtra-media-item" },
      el("span", { text: `New: ${file.name}` }),
      remove
    ));
  });
}

function canvasPoint(event) {
  const bounds = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - bounds.left) * canvas.width / bounds.width,
    y: (event.clientY - bounds.top) * canvas.height / bounds.height,
  };
}

function startDrawing(event) {
  if (editor.hidden) return;
  isDrawing = true;
  canvas.setPointerCapture(event.pointerId);
  const point = canvasPoint(event);
  context.beginPath();
  context.moveTo(point.x, point.y);
  context.lineCap = "round";
  context.lineJoin = "round";
  context.strokeStyle = erasing ? "#ffffff" : document.querySelector("#brush-color").value;
  context.lineWidth = Number(document.querySelector("#brush-size").value);
  context.lineTo(point.x + 0.01, point.y + 0.01);
  context.stroke();
  drawingChanged = true;
  drawingCleared = false;
}

function continueDrawing(event) {
  if (!isDrawing) return;
  const point = canvasPoint(event);
  context.lineTo(point.x, point.y);
  context.stroke();
}

function stopDrawing() {
  isDrawing = false;
}

function canvasBlob() {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error("Couldn't prepare the drawing for upload."));
    }, "image/png");
  });
}

document.querySelector("#manage-letter").addEventListener("click", () => openEditor());
document.querySelector("#cancel-edit").addEventListener("click", () => {
  editor.hidden = true;
  editingLetter = null;
  editMedia = [];
  pendingMedia = [];
  mediaInput.value = "";
  showEditorMessage("");
});

mediaInput.addEventListener("change", () => {
  const selected = [...mediaInput.files];
  if (editMedia.length + pendingMedia.length + selected.length > 10) {
    showEditorMessage("The letter can contain up to 10 images or videos.");
    mediaInput.value = "";
    return;
  }
  const oversized = selected.find((file) => file.size > 25 * 1024 * 1024);
  if (oversized) {
    showEditorMessage(`${oversized.name} is larger than 25 MB.`);
    mediaInput.value = "";
    return;
  }
  pendingMedia.push(...selected);
  showEditorMessage("");
  renderEditorMedia();
  mediaInput.value = "";
});

document.querySelector("#brush-color").addEventListener("input", () => { erasing = false; });
document.querySelector("#brush-size").addEventListener("input", () => { erasing = false; });
document.querySelector("#eraser").addEventListener("click", (event) => {
  erasing = !erasing;
  event.currentTarget.setAttribute("aria-pressed", String(erasing));
});
document.querySelector("#clear-drawing").addEventListener("click", () => {
  context.clearRect(0, 0, canvas.width, canvas.height);
  drawingChanged = true;
  drawingCleared = true;
});

canvas.addEventListener("pointerdown", startDrawing);
canvas.addEventListener("pointermove", continueDrawing);
canvas.addEventListener("pointerup", stopDrawing);
canvas.addEventListener("pointercancel", stopDrawing);

editorForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const saveButton = document.querySelector("#save-letter");
  const title = document.querySelector("#xtra-title").value.trim();
  const body = document.querySelector("#xtra-body").value;
  if (!title) return showEditorMessage("Enter a title for your letter.");

  saveButton.disabled = true;
  showEditorMessage("Saving your letter...");

  try {
    const formData = new FormData();
    pendingMedia.forEach((file) => formData.append("media", file));
    if (drawingChanged && !drawingCleared) {
      formData.append("drawing", await canvasBlob(), "drawing.png");
    }

    let uploaded = { media: [], drawing: null };
    if ([...formData.keys()].length) {
      uploaded = await api("/xtra-special/upload", { method: "POST", body: formData });
    }

    const drawing = drawingChanged
      ? (drawingCleared ? null : uploaded.drawing)
      : (editingLetter && editingLetter.drawing) || null;
    const path = editingLetter ? `/xtra-special/${editingLetter._id}` : "/xtra-special";
    const saved = await api(path, {
      method: editingLetter ? "PUT" : "POST",
      body: JSON.stringify({
        title,
        body,
        media: [...editMedia, ...uploaded.media],
        drawing,
        visibleAt: visibleAtInput.value ? new Date(visibleAtInput.value).toISOString() : null,
      }),
    });

    letters = editingLetter
      ? letters.map((item) => item._id === saved._id ? saved : item)
      : [saved, ...letters];
    letters.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
    editor.hidden = true;
    editingLetter = null;
    pendingMedia = [];
    mediaInput.value = "";
    renderLetters();
    showEditorMessage("");
  } catch (error) {
    showEditorMessage("Couldn't save your letter. " + error.message);
  } finally {
    saveButton.disabled = false;
  }
});

(async () => {
  try {
    const [savedLetters, auth] = await Promise.all([
      api("/xtra-special"),
      api("/auth/me"),
    ]);
    if (!Array.isArray(savedLetters)) throw new Error("The Xtra Special letters response was invalid.");
    isAdmin = auth.user && auth.user.role === "admin";
    document.querySelector("#manage-letter").hidden = !isAdmin;
    letters = savedLetters;
    renderLetters();
  } catch (error) {
    status.textContent = "Couldn't load the letters. " + error.message;
    status.hidden = false;
  }
})();
