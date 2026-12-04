const express = require("express");
const { requireAuth, requireAdmin } = require("../middleware/auth");

module.exports = function crud(Model, { sort = { createdAt: -1 }, filter = () => ({}) } = {}) {
  const router = express.Router();
  router.use(requireAuth);

  router.get("/", async (req, res) => {
    res.json(await Model.find(filter(req)).sort(sort));
  });

  router.post("/", requireAdmin, async (req, res) => {
    res.status(201).json(await Model.create(req.body));
  });

  router.put("/:id", requireAdmin, async (req, res) => {
    const doc = await Model.findByIdAndUpdate(req.params.id, req.body, {
      returnDocument: "after",
      runValidators: true,
    });
    if (!doc) return res.sendStatus(404);
    res.json(doc);
  });

  router.delete("/:id", requireAdmin, async (req, res) => {
    const doc = await Model.findByIdAndDelete(req.params.id);
    if (!doc) return res.sendStatus(404);
    res.json({ message: "Deleted" });
  });

  return router;
};