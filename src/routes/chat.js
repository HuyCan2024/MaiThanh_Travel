const express = require("express");
const mongoose = require("mongoose");
const Conversation = require("../models/Conversation");
const Message = require("../models/Message");
const Notification = require("../models/Notification");
const User = require("../models/User");
const { protect, authorize, writeRateLimiter } = require("../middleware/auth");

const router = express.Router();

const USER_SELECT = "name email role avatar";
const MESSAGE_LIMIT = 300;

const toObjectId = (value) => {
  if (!mongoose.Types.ObjectId.isValid(value)) {
    return null;
  }
  return new mongoose.Types.ObjectId(String(value));
};

const buildParticipantKey = (leftId, rightId) =>
  [String(leftId), String(rightId)].sort().join("_");

const getPartnerUser = (conversation, currentUserId) => {
  const currentId = String(currentUserId);
  const participants = conversation.participants || [];
  return participants.find((participant) => String(participant._id || participant) !== currentId) || null;
};

const ensureConversationAccess = async (conversationId, currentUserId) => {
  const conversation = await Conversation.findById(conversationId).populate("participants", USER_SELECT);
  if (!conversation) {
    return { error: { status: 404, message: "Conversation not found." } };
  }

  const hasAccess = (conversation.participants || []).some(
    (participant) => String(participant._id || participant) === String(currentUserId)
  );

  if (!hasAccess) {
    return { error: { status: 403, message: "Forbidden." } };
  }

  return { conversation };
};

const markMessagesAsRead = (conversationId, userId) =>
  Message.updateMany(
    {
      conversation: conversationId,
      recipient: userId,
      isReadByRecipient: false
    },
    {
      $set: { isReadByRecipient: true }
    }
  );

router.use(protect);

router.get("/support", async (req, res, next) => {
  try {
    if (req.user.role === "admin") {
      return res.status(400).json({ message: "Admin should use /api/chat/threads." });
    }

    const admin = await User.findOne({ role: "admin" }).sort({ createdAt: 1 }).select(USER_SELECT);
    if (!admin) {
      return res.status(404).json({ message: "No admin account available for chat." });
    }

    const guestId = toObjectId(req.user._id);
    const adminId = toObjectId(admin._id);
    if (!guestId || !adminId) {
      return res.status(400).json({ message: "Invalid conversation participants." });
    }

    const participantKey = buildParticipantKey(req.user._id, admin._id);
    const readOnly = ["1", "true", "yes"].includes(String(req.query.readOnly || "").toLowerCase());
    let conversation = await Conversation.findOne({ participantKey }).populate("participants", USER_SELECT);

    if (!conversation && !readOnly) {
      conversation = await Conversation.create({
        participants: [guestId, adminId],
        createdBy: req.user._id,
        lastMessageAt: new Date()
      });
      conversation = await Conversation.findById(conversation._id).populate("participants", USER_SELECT);
    }

    if (!conversation) {
      return res.json({
        conversation: null,
        partner: admin,
        messages: []
      });
    }

    const messages = await Message.find({ conversation: conversation._id })
      .sort({ createdAt: 1 })
      .limit(MESSAGE_LIMIT)
      .populate("sender", USER_SELECT);

    if (!readOnly) {
      await markMessagesAsRead(conversation._id, req.user._id);
    }

    return res.json({
      conversation,
      partner: admin,
      messages
    });
  } catch (error) {
    return next(error);
  }
});

router.get("/threads", authorize("admin"), async (req, res, next) => {
  try {
    const conversations = await Conversation.find({ participants: req.user._id })
      .sort({ lastMessageAt: -1 })
      .populate("participants", USER_SELECT);

    const threads = await Promise.all(
      conversations.map(async (conversation) => {
        const partner = getPartnerUser(conversation, req.user._id);
        const [lastMessage, unreadCount] = await Promise.all([
          Message.findOne({ conversation: conversation._id })
            .sort({ createdAt: -1 })
            .populate("sender", USER_SELECT),
          Message.countDocuments({
            conversation: conversation._id,
            recipient: req.user._id,
            isReadByRecipient: false
          })
        ]);

        return {
          conversation,
          partner,
          lastMessage,
          unreadCount
        };
      })
    );

    return res.json({ threads });
  } catch (error) {
    return next(error);
  }
});

router.get("/threads/:id/messages", async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: "Invalid conversation id." });
    }

    const access = await ensureConversationAccess(id, req.user._id);
    if (access.error) {
      return res.status(access.error.status).json({ message: access.error.message });
    }

    const conversation = access.conversation;
    const partner = getPartnerUser(conversation, req.user._id);
    const messages = await Message.find({ conversation: conversation._id })
      .sort({ createdAt: 1 })
      .limit(MESSAGE_LIMIT)
      .populate("sender", USER_SELECT);

    await markMessagesAsRead(conversation._id, req.user._id);

    return res.json({
      conversation,
      partner,
      messages
    });
  } catch (error) {
    return next(error);
  }
});

router.post("/threads/:id/messages", writeRateLimiter, async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: "Invalid conversation id." });
    }

    const text = String(req.body.text || "").trim();
    if (!text) {
      return res.status(400).json({ message: "Message text is required." });
    }

    const access = await ensureConversationAccess(id, req.user._id);
    if (access.error) {
      return res.status(access.error.status).json({ message: access.error.message });
    }

    const conversation = access.conversation;
    const partner = getPartnerUser(conversation, req.user._id);
    if (!partner) {
      return res.status(400).json({ message: "Conversation partner not found." });
    }

    const message = await Message.create({
      conversation: conversation._id,
      sender: req.user._id,
      recipient: partner._id,
      text,
      isReadByRecipient: false
    });

    await Conversation.findByIdAndUpdate(conversation._id, { lastMessageAt: new Date() });

    const populatedMessage = await Message.findById(message._id).populate("sender", USER_SELECT);

    const recipientLink = partner.role === "admin" ? "/admin" : "/dashboard";
    try {
      await Notification.create({
        user: partner._id,
        actor: req.user._id,
        type: "chat.message",
        title: "New chat message",
        body: `${req.user.name} sent you a new message.`,
        category: "chat",
        link: recipientLink,
        metadata: {
          conversationId: String(conversation._id),
          messageId: String(message._id)
        }
      });
    } catch (notificationError) {
      console.error("Notification creation failed in chat route:", notificationError.message);
    }

    return res.status(201).json({ message: populatedMessage });
  } catch (error) {
    return next(error);
  }
});

module.exports = router;
