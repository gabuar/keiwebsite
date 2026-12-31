const envelope = document.querySelector("#envelope");
const letter = document.querySelector("#letter");
const editor = document.querySelector("#editor");
const editorForm = document.querySelector("#editor-form");
const editorMessage = document.querySelector("#editor-message");
const visibleAtInput = document.querySelector("#xtra-visible-at");
const mediaInput = document.querySelector("#xtra-files");
const mediaList = document.querySelector("#editor-media");
const canvas = document.querySelector("#paint-canvas");
const context = canvas.getContext("2d");

const defaultTitle = "A little something for you";
let content = { title: defaultTitle, body: "", media: [], drawing: null };
let editMedia = [];
let isAdmin = false;
let pendingMedia = [];
let drawingChanged = false;
let drawingCleared = false;
let isDrawing = false;
let erasing = false;

function renderContent() {
  document.querySelector("#letter-title").textContent = content.title || defaultTitle;
  document.querySelector("#letter-body").textContent = content.body || "";

  const media = document.querySelector("#letter-media");
  media.replaceChildren(...(content.media || []).map((asset) => {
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

  const drawingFigure = document.querySelector("#letter-drawing");
  drawingFigure.hidden = !content.drawing;
  if (content.drawing) drawingFigure.querySelector("img").src = content.drawing.url;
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

function openEditor() {
  editor.hidden = false;
  document.querySelector("#xtra-title").value = content.title || defaultTitle;
  document.querySelector("#xtra-body").value = content.body || "";
  visibleAtInput.value = content.visibleAt ? toLocalInput(content.visibleAt) : "";
  document.querySelector("#editor h2").textContent = content.exists
    ? "Edit your Xtra Special"
    : "Create your Xtra Special";
  document.querySelector("#save-letter").textContent = content.exists ? "Save changes" : "Create letter";
  editMedia = [...(content.media || [])];
  pendingMedia = [];
  mediaInput.value = "";
  showEditorMessage("");
  renderEditorMedia();
  resetDrawing();
  editor.scrollIntoView({ behavior: "smooth", block: "start" });
}

function resetDrawing() {
  context.clearRect(0, 0, canvas.width, canvas.height);
  drawingChanged = false;
  drawingCleared = false;

  if (!content.drawing) return;
  const image = new Image();
  image.crossOrigin = "anonymous";
  image.onload = () => context.drawImage(image, 0, 0, canvas.width, canvas.height);
  image.src = content.drawing.url;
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

envelope.addEventListener("click", () => {
  if (envelope.classList.contains("is-open")) return;
  envelope.classList.add("is-open");
  envelope.setAttribute("aria-expanded", "true");
  envelope.setAttribute("aria-label", "Special letter opened");
  document.querySelector(".envelope-hint").hidden = true;
  window.setTimeout(() => {
    letter.hidden = false;
    renderContent();
  }, 420);
});

document.querySelector("#close-letter").addEventListener("click", () => {
  editor.hidden = true;
  letter.hidden = true;
  envelope.classList.remove("is-open");
  envelope.setAttribute("aria-expanded", "false");
  envelope.setAttribute("aria-label", "Open the special letter");
  document.querySelector(".envelope-hint").hidden = false;
  window.scrollTo({ top: 0, behavior: "smooth" });
});

document.querySelector("#edit-letter").addEventListener("click", () => {
  openEditor();
});

document.querySelector("#manage-letter").addEventListener("click", openEditor);

document.querySelector("#cancel-edit").addEventListener("click", () => {
  editor.hidden = true;
  editMedia = [...content.media];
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
      : content.drawing;
    const saved = await api("/xtra-special", {
      method: "PUT",
      body: JSON.stringify({
        title,
        body,
        media: [...editMedia, ...uploaded.media],
        drawing,
        visibleAt: visibleAtInput.value ? new Date(visibleAtInput.value).toISOString() : null,
      }),
    });

    content = saved;
    editMedia = [...content.media];
    pendingMedia = [];
    mediaInput.value = "";
    editor.hidden = true;
    document.querySelector("#manage-letter").textContent = "Edit Xtra Special";
    document.querySelector("#xtra-stage").hidden = false;
    document.querySelector("#xtra-status").hidden = true;
    envelope.disabled = false;
    renderContent();
    showEditorMessage("");
  } catch (error) {
    showEditorMessage("Couldn't save your letter. " + error.message);
  } finally {
    saveButton.disabled = false;
  }
});

(async () => {
  try {
    const [page, auth] = await Promise.all([
      api("/xtra-special"),
      api("/auth/me"),
    ]);
    isAdmin = auth.user && auth.user.role === "admin";
    const manageButton = document.querySelector("#manage-letter");
    manageButton.hidden = !isAdmin;

    if (page.available) {
      content = page;
      document.querySelector("#edit-letter").hidden = !isAdmin;
      manageButton.textContent = page.exists ? "Edit Xtra Special" : "Create Xtra Special";
      renderContent();
    } else {
      document.querySelector("#xtra-stage").hidden = true;
      envelope.disabled = true;
      if (isAdmin) {
        manageButton.textContent = "Create Xtra Special";
      } else {
        const status = document.querySelector("#xtra-status");
        status.textContent = page.visibleAt
          ? `This letter will be available on ${new Date(page.visibleAt).toLocaleString()}.`
          : "A special letter hasn't been shared yet.";
        status.hidden = false;
      }
    }
  } catch (error) {
    const status = document.querySelector("#xtra-status");
    status.textContent = "Couldn't load the letter. " + error.message;
    status.hidden = false;
    envelope.disabled = true;
  }
})();
