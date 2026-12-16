const sections = {
  home: {
    label: "Home updates",
    endpoint: "/home-updates",
    fields: [
      { name: "title", label: "Title", type: "text", required: true },
      { name: "body", label: "Update", type: "textarea", rows: "5", required: true },
    ],
    sub: (x) => x.body,
  },
  photos: {
    label: "Photos",
    fields: [
      { name: "title", label: "Title", type: "text", required: true },
      { name: "caption", label: "Caption", type: "text" },
    ],
    sub: (x) => x.caption || "",
  },
  letters: {
    label: "Letters",
    fields: [
      { name: "title", label: "Title", type: "text", required: true },
      { name: "body", label: "Letter", type: "textarea", required: true },
      { name: "publishAt", label: "Unlocks on (leave empty = now)", type: "datetime-local" },
    ],
    sub: (x) => {
      const when = new Date(x.publishAt);
      return when > new Date()
        ? "🔒 Locked until " + when.toLocaleString("en-PH")
        : "Published " + when.toLocaleDateString("en-PH");
    },
  },
  favorites: {
    label: "Favorites",
    fields: [
      { name: "name", label: "Name", type: "text", required: true },
      { name: "category", label: "Category (e.g. Snacks)", type: "text" },
      { name: "price", label: "Price (₱)", type: "number", required: true },
      { name: "imageUrl", label: "Image URL", type: "url" },
      { name: "shopeeUrl", label: "Shopee link", type: "url", required: true },
      { name: "note", label: "Note", type: "text" },
    ],
    sub: (x) => "₱" + x.price + (x.category ? " • " + x.category : ""),
  },
  music: {
    label: "Music",
    fields: [
      { name: "title", label: "Song title", type: "text", required: true },
      { name: "artist", label: "Artist", type: "text", required: true },
      { name: "description", label: "Description", type: "textarea", rows: "4" },
    ],
    sub: (x) => (x.sourceType === "embed" ? "Embedded player" : x.sourceType === "audio" ? "Audio link" : "Uploaded file") + " • " + x.artist,
  },
};

const tabsMount = document.querySelector("#tabs");
const formMount = document.querySelector("#form");
const formTitle = document.querySelector("#form-title");
const listMount = document.querySelector("#list");
const msg = document.querySelector("#msg");

let current = "photos";
let editing = null; // the item being edited, or null when adding

function sectionPath(section = current) {
  return sections[section].endpoint || "/" + section;
}

function say(text, ok = false) {
  msg.textContent = text;
  msg.classList.toggle("success", ok);
}

// Convert a stored date to the format <input type="datetime-local"> wants
function toLocalInput(iso) {
  const d = new Date(iso);
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 16);
}

function renderTabs() {
  tabsMount.replaceChildren(...Object.entries(sections).map(([key, s]) => {
    const chip = el("button", {
      type: "button",
      class: "chip" + (key === current ? " active" : ""),
      text: s.label,
    });
    chip.addEventListener("click", () => {
      current = key;
      editing = null;
      say("");
      renderAll();
    });
    return chip;
  }));
}

function renderForm() {
  const s = sections[current];
  formTitle.textContent = (editing ? "Edit " : "Add ") + s.label.toLowerCase();

  const form = el("form", { class: "form", novalidate: "" });
  const inputs = {};

  for (const f of s.fields) {
    const input = f.type === "textarea"
      ? el("textarea", { id: "f-" + f.name, rows: f.rows || "9" })
      : el("input", { id: "f-" + f.name, type: f.type });
    if (f.type === "number") { input.step = "0.01"; input.min = "0"; }

    if (editing && editing[f.name] != null) {
      input.value = f.type === "datetime-local"
        ? toLocalInput(editing[f.name])
        : String(editing[f.name]);
    }
    inputs[f.name] = input;
    form.append(el("div", { class: "field" },
      el("label", { for: "f-" + f.name, text: f.label + (f.required ? " *" : "") }),
      input
    ));
  }

let imageInput = null;
let audioInput = null;
let audioUrlInput = null;
let musicSource = null;

if (current === "photos" && !editing) {
  imageInput = el("input", {
    type: "file",
    id: "photo-image",
    accept: "image/jpeg,image/png,image/webp",
    required: true
  });
  const imageHint = el("small", {
    class: "file-hint",
    text: "JPG, PNG, or WebP · max 5 MB",
    "aria-live": "polite"
  });
  imageInput.addEventListener("change", () => {
    imageHint.textContent = imageInput.files[0]
      ? imageInput.files[0].name
      : "JPG, PNG, or WebP · max 5 MB";
  });

  form.append(
    el("div", { class: "field" },
      el("label", { for: "photo-image", text: "Select Image *" }),
      imageInput,
      imageHint
    )
  );
}

if (current === "music" && !editing) {
  musicSource = el("select", { id: "music-source" },
    el("option", { value: "upload", text: "Upload an audio file" }),
    el("option", { value: "link", text: "Add a music link" })
  );
  const sourceInput = el("div", { class: "field" });

  function renderMusicSource() {
    audioInput = null;
    audioUrlInput = null;

    if (musicSource.value === "upload") {
      audioInput = el("input", {
        type: "file",
        id: "music-audio",
        accept: ".mp3,.m4a,.aac,.ogg,.wav,.webm,.flac",
        required: true
      });
      const hint = el("small", {
        class: "file-hint",
        text: "MP3, M4A, AAC, OGG, WAV, WebM, or FLAC · max 30 MB",
        "aria-live": "polite"
      });
      audioInput.addEventListener("change", () => {
        hint.textContent = audioInput.files[0]
          ? audioInput.files[0].name
          : "MP3, M4A, AAC, OGG, WAV, WebM, or FLAC · max 30 MB";
      });
      sourceInput.replaceChildren(
        el("label", { for: "music-audio", text: "Audio file *" }),
        audioInput,
        hint
      );
    } else {
      audioUrlInput = el("input", {
        type: "url",
        id: "music-link",
        placeholder: "https://...",
        required: true
      });
      sourceInput.replaceChildren(
        el("label", { for: "music-link", text: "Music link *" }),
        audioUrlInput,
        el("small", {
          class: "file-hint",
          text: "Direct audio file, Spotify, YouTube, or YouTube Music link. Some tracks may require a provider account.",
        })
      );
    }
  }

  musicSource.addEventListener("change", renderMusicSource);
  form.append(
    el("div", { class: "field" },
      el("label", { for: "music-source", text: "Add music by" }),
      musicSource
    ),
    sourceInput
  );
  renderMusicSource();
}

  const submit = el("button", { class: "btn", type: "submit", text: editing ? "Save changes" : "Add" });
  form.append(submit);

  if (editing) {
    const cancel = el("button", { class: "btn btn-ghost", type: "button", text: "Cancel" });
    cancel.addEventListener("click", () => { editing = null; say(""); renderAll(); });
    form.append(cancel);
  }

  
form.addEventListener("submit", async (e) => {
  e.preventDefault();

  const body = {};

  for (const f of s.fields) {
    const v = inputs[f.name].value;

    if (f.required && !v.trim()) {
      return say(f.label + " is required.");
    }

    if (f.type === "number") body[f.name] = Number(v);
    else if (f.type === "datetime-local") {
      if (v) body[f.name] = new Date(v).toISOString();
    }
    else body[f.name] = v.trim();
  }

  if (current === "favorites") {
    body.priceUpdatedAt = new Date().toISOString();
  }

  submit.disabled = true;

  try {
    if (current === "photos" && !editing) {
      const file = imageInput.files[0];

      if (!file) {
        throw new Error("Please select an image.");
      }

      const formData = new FormData();

      formData.append("title", body.title);
      formData.append("caption", body.caption || "");
      formData.append("image", file);

      await api("/photos/upload", {
        method: "POST",
        body: formData
      });

    } else if (current === "music" && !editing) {
      if (musicSource.value === "upload") {
        const file = audioInput.files[0];
        if (!file) throw new Error("Please select an audio file.");

        const formData = new FormData();
        formData.append("title", body.title);
        formData.append("artist", body.artist);
        formData.append("description", body.description || "");
        formData.append("audio", file);

        await api("/music/upload", {
          method: "POST",
          body: formData
        });
      } else {
        const sourceUrl = audioUrlInput.value.trim();
        if (!sourceUrl) throw new Error("Please enter a music link.");

        await api("/music", {
          method: "POST",
          body: JSON.stringify({
            title: body.title,
            artist: body.artist,
            description: body.description || "",
            sourceUrl
          })
        });
      }

    } else {
      await api(editing
        ? `${sectionPath()}/${editing._id}`
        : sectionPath(), {
        method: editing ? "PUT" : "POST",
        body: JSON.stringify(body)
      });
    }

    say(editing ? "Saved." : "Added.", true);
    editing = null;
    renderAll();

  } catch (err) {
    say(err.message);
    submit.disabled = false;
  }
});


  formMount.replaceChildren(form);
}

async function renderList() {
  showStatus(listMount, "Loading…");
  try {
    const items = await api(sectionPath());
    if (!items.length) return showStatus(listMount, "Nothing yet.");
    const s = sections[current];

    listMount.replaceChildren(...items.map((item) => {
      const edit = el("button", { class: "mini", type: "button", text: "Edit" });
      edit.addEventListener("click", () => {
        editing = item;
        say("");
        renderForm();
        window.scrollTo({ top: 0, behavior: "smooth" });
      });

      const del = el("button", { class: "mini danger", type: "button", text: "Delete" });
      del.addEventListener("click", async () => {
        if (!confirm("Delete \"" + (item.title || item.name) + "\"? This can't be undone.")) return;
        try {
          await api(`${sectionPath()}/${item._id}`, { method: "DELETE" });
          say("Deleted.", true);
          if (editing && editing._id === item._id) editing = null;
          renderAll();
        } catch (err) { say(err.message); }
      });

      return el("div", { class: "row" },
        el("div", { class: "row-text" },
          el("strong", { text: item.title || item.name }),
          el("small", { text: s.sub(item) })
        ),
        el("div", { class: "row-actions" }, edit, del)
      );
    }));
  } catch (err) {
    showStatus(listMount, "Couldn't load. " + err.message, true);
  }
}

function renderAll() {
  renderTabs();
  renderForm();
  renderList();
}

renderAll();