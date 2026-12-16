const express = require("express");
const { requireAuth, requireAdmin } = require("../middleware/auth");
const createNotification = require("../utils/createNotification");

module.exports = function crud(Model, {
  sort = { createdAt: -1 },
  filter = () => ({}),
  section,
} = {}) {
  const router = express.Router();
  router.use(requireAuth);

  async function notify(action, doc) {
    if (!section) return;
    if (section === "letters" && action === "removed" && doc.publishAt > new Date()) return;
    await createNotification(
      section,
      action,
      doc.title || doc.name,
      section === "letters" ? doc.publishAt : undefined
    );
  }

  router.get("/", async (req, res) => {
    res.json(await Model.find(filter(req)).sort(sort));
  });

  router.post("/", requireAdmin, async (req, res) => {
    const doc = await Model.create(req.body);
    await notify("added", doc);
    res.status(201).json(doc);
  });

  router.put("/:id", requireAdmin, async (req, res) => {
    const doc = await Model.findByIdAndUpdate(req.params.id, req.body, {
      returnDocument: "after",
      runValidators: true,
    });
    if (!doc) return res.sendStatus(404);
    await notify("updated", doc);
    res.json(doc);
  });

  router.delete("/:id", requireAdmin, async (req, res) => {
    const doc = await Model.findByIdAndDelete(req.params.id);
    if (!doc) return res.sendStatus(404);
    await notify("removed", doc);
    res.json({ message: "Deleted" });
  });

  return router;
};