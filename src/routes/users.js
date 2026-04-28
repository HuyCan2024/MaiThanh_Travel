const express = require("express");
const User = require("../models/User");
const { protect } = require("../middleware/auth");

const router = express.Router();

const userPayload = (user) => ({
  id: user._id,
  name: user.name,
  email: user.email,
  role: user.role,
  avatar: user.avatar,
  bio: user.bio
});

router.get("/me", protect, async (req, res) => {
  return res.json({ user: userPayload(req.user) });
});

router.patch("/me", protect, async (req, res, next) => {
  try {
    const { name, bio, avatar, password } = req.body;
    const user = await User.findById(req.user._id);

    if (!user) {
      return res.status(404).json({ message: "User not found." });
    }

    if (name !== undefined) {
      const normalizedName = String(name).trim();
      if (!normalizedName) {
        return res.status(400).json({ message: "Name cannot be empty." });
      }
      user.name = normalizedName;
    }

    if (bio !== undefined) {
      user.bio = String(bio).trim().slice(0, 300);
    }

    if (avatar !== undefined) {
      user.avatar = String(avatar).trim();
    }

    if (password !== undefined) {
      const normalizedPassword = String(password);
      if (normalizedPassword.length < 6) {
        return res.status(400).json({ message: "Password must be at least 6 characters." });
      }
      user.password = normalizedPassword;
    }

    await user.save();
    return res.json({ user: userPayload(user) });
  } catch (error) {
    return next(error);
  }
});

module.exports = router;
