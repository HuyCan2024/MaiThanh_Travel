const mongoose = require("mongoose");

const tourSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true
    },
    location: {
      type: String,
      required: true,
      trim: true
    },
    duration: {
      type: String,
      required: true
    },
    price: {
      type: Number,
      required: true,
      min: 0
    },
    image: {
      type: String,
      required: true
    },
    rating: {
      type: Number,
      default: 4.7,
      min: 0,
      max: 5
    },
    description: {
      type: String,
      required: true
    },
    highlights: {
      type: [String],
      default: []
    },
    maxGroupSize: {
      type: Number,
      default: 12
    },
    startDates: {
      type: [Date],
      default: []
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User"
    }
  },
  { timestamps: true }
);

tourSchema.index({ location: 1, price: 1 });
tourSchema.index({ rating: -1, createdAt: -1 });

module.exports = mongoose.model("Tour", tourSchema);
