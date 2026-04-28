const mongoose = require("mongoose");

const conversationSchema = new mongoose.Schema(
  {
    participants: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true
      }
    ],
    participantKey: {
      type: String,
      unique: true,
      index: true
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    },
    lastMessageAt: {
      type: Date,
      default: Date.now
    }
  },
  { timestamps: true }
);

conversationSchema.index({ participants: 1, lastMessageAt: -1 });

conversationSchema.pre("validate", function normalizeParticipants(next) {
  if (!Array.isArray(this.participants) || this.participants.length !== 2) {
    return next(new Error("Conversation requires exactly 2 participants."));
  }

  const ids = this.participants.map((item) => {
    const candidate =
      item && typeof item === "object" && item._id ? item._id : item;
    return String(candidate);
  });
  const uniqueIds = [...new Set(ids)].sort();

  if (uniqueIds.length !== 2) {
    return next(new Error("Conversation participants must be unique users."));
  }

  const hasInvalidId = uniqueIds.some((id) => !mongoose.Types.ObjectId.isValid(id));
  if (hasInvalidId) {
    return next(new Error("Conversation participants contain invalid user id."));
  }

  this.participantKey = uniqueIds.join("_");
  this.participants = uniqueIds.map((id) => new mongoose.Types.ObjectId(id));
  return next();
});

module.exports = mongoose.model("Conversation", conversationSchema);
