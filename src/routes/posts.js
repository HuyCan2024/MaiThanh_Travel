const express = require("express");
const mongoose = require("mongoose");
const Post = require("../models/Post");
const { protect } = require("../middleware/auth");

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
    const { tag, limit = 20 } = req.query;
    const safeLimit = Math.min(Math.max(Number(limit) || 20, 1), 60);

    const filter = {};
    if (tag) {
      filter.tags = String(tag).toLowerCase();
    }

    const posts = await Post.find(filter)
      .populate("author", "name role avatar")
      .sort({ createdAt: -1 })
      .limit(safeLimit);

    return res.json({ posts });
  } catch (error) {
    return next(error);
  }
});

router.get("/mine", protect, async (req, res, next) => {
  try {
    const posts = await Post.find({ author: req.user._id })
      .populate("author", "name role avatar")
      .sort({ createdAt: -1 });

    return res.json({ posts });
  } catch (error) {
    return next(error);
  }
});

router.get("/:id", async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: "Invalid post id." });
    }

    const post = await Post.findById(req.params.id).populate("author", "name role avatar");
    if (!post) {
      return res.status(404).json({ message: "Post not found." });
    }

    return res.json({ post });
  } catch (error) {
    return next(error);
  }
});

router.post("/", protect, async (req, res, next) => {
  try {
    const { content = "", image = "" } = req.body;
    const normalizedContent = String(content).trim();

    if (!normalizedContent) {
      return res.status(400).json({ message: "Post content is required." });
    }

    const post = await Post.create({
      author: req.user._id,
      content: normalizedContent,
      image: String(image || "").trim(),
      tags: parseTags(req.body.tags)
    });

    const populated = await post.populate("author", "name role avatar");
    return res.status(201).json({ post: populated });
  } catch (error) {
    return next(error);
  }
});

router.patch("/:id", protect, async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: "Invalid post id." });
    }

    const post = await Post.findById(req.params.id);
    if (!post) {
      return res.status(404).json({ message: "Post not found." });
    }

    const isOwner = post.author.toString() === req.user._id.toString();
    if (!isOwner && req.user.role !== "admin") {
      return res.status(403).json({ message: "Forbidden." });
    }

    if (req.body.content !== undefined) {
      const content = String(req.body.content).trim();
      if (!content) {
        return res.status(400).json({ message: "Content cannot be empty." });
      }
      post.content = content;
    }

    if (req.body.image !== undefined) {
      post.image = String(req.body.image || "").trim();
    }

    if (req.body.tags !== undefined) {
      post.tags = parseTags(req.body.tags);
    }

    await post.save();
    const populated = await post.populate("author", "name role avatar");
    return res.json({ post: populated });
  } catch (error) {
    return next(error);
  }
});

router.delete("/:id", protect, async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: "Invalid post id." });
    }

    const post = await Post.findById(req.params.id);
    if (!post) {
      return res.status(404).json({ message: "Post not found." });
    }

    const isOwner = post.author.toString() === req.user._id.toString();
    if (!isOwner && req.user.role !== "admin") {
      return res.status(403).json({ message: "Forbidden." });
    }

    await post.deleteOne();
    return res.json({ message: "Post deleted." });
  } catch (error) {
    return next(error);
  }
});

router.post("/:id/like", protect, async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: "Invalid post id." });
    }

    const post = await Post.findById(req.params.id);
    if (!post) {
      return res.status(404).json({ message: "Post not found." });
    }

    const userId = req.user._id.toString();
    const likedIndex = post.likedBy.findIndex((item) => item.toString() === userId);

    let liked = false;
    if (likedIndex > -1) {
      post.likedBy.splice(likedIndex, 1);
      liked = false;
    } else {
      post.likedBy.push(req.user._id);
      liked = true;
    }

    post.likesCount = post.likedBy.length;
    await post.save();

    return res.json({
      liked,
      likesCount: post.likesCount
    });
  } catch (error) {
    return next(error);
  }
});

module.exports = router;
