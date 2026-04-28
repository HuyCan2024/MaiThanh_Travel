const express = require("express");
const Tour = require("../models/Tour");
const { protect, authorize } = require("../middleware/auth");

const router = express.Router();

const buildRegex = (input) => new RegExp(String(input).trim(), "i");

const sortMap = {
  latest: { createdAt: -1 },
  "price-asc": { price: 1, rating: -1 },
  "price-desc": { price: -1, rating: -1 },
  rating: { rating: -1, price: 1 },
  title: { title: 1 }
};

router.get("/", async (req, res, next) => {
  try {
    const { q, location, minPrice, maxPrice, sort = "latest" } = req.query;
    const filter = {};
    const priceFilter = {};

    if (location) {
      filter.location = buildRegex(location);
    }

    if (q) {
      filter.$or = [
        { title: buildRegex(q) },
        { location: buildRegex(q) },
        { description: buildRegex(q) }
      ];
    }

    if (minPrice !== undefined) {
      const parsedMin = Number(minPrice);
      if (!Number.isFinite(parsedMin) || parsedMin < 0) {
        return res.status(400).json({ message: "minPrice must be a non-negative number." });
      }
      priceFilter.$gte = parsedMin;
    }

    if (maxPrice !== undefined) {
      const parsedMax = Number(maxPrice);
      if (!Number.isFinite(parsedMax) || parsedMax < 0) {
        return res.status(400).json({ message: "maxPrice must be a non-negative number." });
      }
      priceFilter.$lte = parsedMax;
    }

    if (
      priceFilter.$gte !== undefined &&
      priceFilter.$lte !== undefined &&
      priceFilter.$gte > priceFilter.$lte
    ) {
      return res.status(400).json({ message: "minPrice cannot be greater than maxPrice." });
    }

    if (Object.keys(priceFilter).length) {
      filter.price = priceFilter;
    }

    const safeSort = sortMap[sort] ? sort : "latest";

    const [tours, locations] = await Promise.all([
      Tour.find(filter)
        .select("title location duration price image rating description highlights maxGroupSize startDates")
        .sort(sortMap[safeSort])
        .lean(),
      Tour.distinct("location")
    ]);

    return res.json({
      tours,
      filters: {
        locations: locations.filter(Boolean).sort((left, right) => left.localeCompare(right)),
        total: tours.length
      }
    });
  } catch (error) {
    return next(error);
  }
});

router.get("/featured", async (req, res, next) => {
  try {
    const tours = await Tour.find().sort({ rating: -1, createdAt: -1 }).limit(6);
    return res.json({ tours });
  } catch (error) {
    return next(error);
  }
});

router.get("/:id", async (req, res, next) => {
  try {
    const tour = await Tour.findById(req.params.id);
    if (!tour) {
      return res.status(404).json({ message: "Tour not found." });
    }
    return res.json({ tour });
  } catch (error) {
    return next(error);
  }
});

router.post("/", protect, authorize("admin"), async (req, res, next) => {
  try {
    const tour = await Tour.create({
      ...req.body,
      createdBy: req.user._id
    });

    return res.status(201).json({ tour });
  } catch (error) {
    return next(error);
  }
});

router.put("/:id", protect, authorize("admin"), async (req, res, next) => {
  try {
    const tour = await Tour.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true
    });

    if (!tour) {
      return res.status(404).json({ message: "Tour not found." });
    }

    return res.json({ tour });
  } catch (error) {
    return next(error);
  }
});

router.delete("/:id", protect, authorize("admin"), async (req, res, next) => {
  try {
    const tour = await Tour.findByIdAndDelete(req.params.id);

    if (!tour) {
      return res.status(404).json({ message: "Tour not found." });
    }

    return res.json({ message: "Tour removed." });
  } catch (error) {
    return next(error);
  }
});

module.exports = router;
