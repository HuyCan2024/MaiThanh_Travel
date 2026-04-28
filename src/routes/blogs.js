const express = require("express");
const mongoose = require("mongoose");
const Blog = require("../models/Blog");
const { protect, authorize, writeRateLimiter } = require("../middleware/auth");

const router = express.Router();

const parseTags = (tagsInput) => {
  if (!tagsInput) {
    return [];
  }

  if (Array.isArray(tagsInput)) {
    return tagsInput
      .map((tag) => String(tag).trim().toLowerCase())
      .filter(Boolean)
      .slice(0, 8);
  }

  return String(tagsInput)
    .split(",")
    .map((tag) => tag.trim().toLowerCase())
    .filter(Boolean)
    .slice(0, 8);
};

router.get("/", async (req, res, next) => {
  try {
    const safeLimit = Math.min(Math.max(Number(req.query.limit) || 0, 0), 24);
    const summaryProjection = "title slug excerpt coverImage tags location publishedAt createdAt updatedAt";

    let query = Blog.find()
      .select(summaryProjection)
      .populate("author", "name role avatar")
      .sort({ publishedAt: -1 });
    if (safeLimit > 0) {
      query = query.limit(safeLimit);
    }

    const blogs = await query;
    return res.json({ blogs });
  } catch (error) {
    return next(error);
  }
});

router.get("/:identifier", async (req, res, next) => {
  try {
    const { identifier } = req.params;
    let blog = null;

    if (mongoose.Types.ObjectId.isValid(identifier)) {
      blog = await Blog.findById(identifier).populate("author", "name role avatar");
    }

    if (!blog) {
      blog = await Blog.findOne({ slug: identifier }).populate("author", "name role avatar");
    }

    if (!blog) {
      return res.status(404).json({ message: "Blog not found." });
    }

    return res.json({ blog });
  } catch (error) {
    return next(error);
  }
});

router.post("/", protect, authorize("admin"), writeRateLimiter, async (req, res, next) => {
  try {
    const payload = {
      ...req.body,
      tags: parseTags(req.body.tags)
    };

    const blog = await Blog.create({
      ...payload,
      author: req.user._id
    });

    const populated = await blog.populate("author", "name role avatar");
    return res.status(201).json({ blog: populated });
  } catch (error) {
    return next(error);
  }
});

router.put("/:id", protect, authorize("admin"), writeRateLimiter, async (req, res, next) => {
  try {
    const blog = await Blog.findByIdAndUpdate(
      req.params.id,
      {
        ...req.body,
        tags: req.body.tags !== undefined ? parseTags(req.body.tags) : undefined
      },
      {
        new: true,
        runValidators: true
      }
    ).populate("author", "name role avatar");

    if (!blog) {
      return res.status(404).json({ message: "Blog not found." });
    }

    return res.json({ blog });
  } catch (error) {
    return next(error);
  }
});

router.patch("/:id", protect, authorize("admin"), writeRateLimiter, async (req, res, next) => {
  try {
    const blog = await Blog.findByIdAndUpdate(
      req.params.id,
      {
        ...req.body,
        tags: req.body.tags !== undefined ? parseTags(req.body.tags) : undefined
      },
      {
        new: true,
        runValidators: true
      }
    ).populate("author", "name role avatar");

    if (!blog) {
      return res.status(404).json({ message: "Blog not found." });
    }

    return res.json({ blog });
  } catch (error) {
    return next(error);
  }
});

router.delete("/:id", protect, authorize("admin"), writeRateLimiter, async (req, res, next) => {
  try {
    const blog = await Blog.findByIdAndDelete(req.params.id);

    if (!blog) {
      return res.status(404).json({ message: "Blog not found." });
    }

    return res.json({ message: "Blog removed." });
  } catch (error) {
    return next(error);
  }
});

module.exports = router;
