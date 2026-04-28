const mongoose = require("mongoose");
const dotenv = require("dotenv");
const connectDB = require("./src/config/db");
const User = require("./src/models/User");
const Tour = require("./src/models/Tour");
const Blog = require("./src/models/Blog");
const Booking = require("./src/models/Booking");
const Post = require("./src/models/Post");
const Conversation = require("./src/models/Conversation");
const Message = require("./src/models/Message");
const Notification = require("./src/models/Notification");

dotenv.config();

const tourSeed = [
  {
    title: "Sapa Mountain Escape",
    location: "Sapa, Vietnam",
    duration: "4 days 3 nights",
    price: 265,
    image:
      "https://images.unsplash.com/photo-1595958911060-9d08f0db4e3d?auto=format&fit=crop&w=1200&q=80",
    rating: 4.9,
    description:
      "Wake up above the clouds and trek through layered rice terraces with local guides and cozy eco-lodges.",
    highlights: ["Cloud hunting", "Terraced rice valley", "Ethnic village dinner"],
    maxGroupSize: 14,
    startDates: ["2026-05-11", "2026-05-18", "2026-06-02"]
  },
  {
    title: "Da Nang Coastal Luxury",
    location: "Da Nang, Vietnam",
    duration: "3 days 2 nights",
    price: 190,
    image:
      "https://images.unsplash.com/photo-1528127269322-539801943592?auto=format&fit=crop&w=1200&q=80",
    rating: 4.8,
    description:
      "Mix beach relaxation, city lights, and fine seafood in a short premium getaway.",
    highlights: ["My Khe beach sunrise", "Dragon Bridge show", "Seafood tasting menu"],
    maxGroupSize: 12,
    startDates: ["2026-05-09", "2026-05-16", "2026-05-30"]
  },
  {
    title: "Hoi An Lantern Journey",
    location: "Hoi An, Vietnam",
    duration: "2 days 1 night",
    price: 145,
    image:
      "https://images.unsplash.com/photo-1555400082-38f0f5f5f2f6?auto=format&fit=crop&w=1200&q=80",
    rating: 4.95,
    description:
      "Drift through yellow old-town alleys, release lanterns on the river, and join a heritage food trail.",
    highlights: ["Lantern river night", "Old quarter bike tour", "Traditional cooking class"],
    maxGroupSize: 10,
    startDates: ["2026-05-07", "2026-05-14", "2026-05-21"]
  },
  {
    title: "Ha Long Bay Premium Cruise",
    location: "Ha Long, Vietnam",
    duration: "3 days 2 nights",
    price: 320,
    image:
      "https://images.unsplash.com/photo-1528123778681-01fc2f62fb58?auto=format&fit=crop&w=1200&q=80",
    rating: 4.92,
    description:
      "Sail limestone karsts on a boutique cruise with kayaking, cave discovery, and sunset deck parties.",
    highlights: ["Boutique overnight cruise", "Kayaking coves", "Sunset deck session"],
    maxGroupSize: 16,
    startDates: ["2026-05-12", "2026-05-19", "2026-06-01"]
  },
  {
    title: "Phu Quoc Island Chill",
    location: "Phu Quoc, Vietnam",
    duration: "4 days 3 nights",
    price: 289,
    image:
      "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=1200&q=80",
    rating: 4.86,
    description:
      "A tropical reset with snorkeling, beach hopping, and night market flavor discovery.",
    highlights: ["Snorkeling spots", "Cable car sea view", "Night market street food"],
    maxGroupSize: 18,
    startDates: ["2026-05-10", "2026-05-24", "2026-06-03"]
  },
  {
    title: "Da Lat Pine & Coffee Route",
    location: "Da Lat, Vietnam",
    duration: "3 days 2 nights",
    price: 175,
    image:
      "https://images.unsplash.com/photo-1580100586930-77f4f5f56722?auto=format&fit=crop&w=1200&q=80",
    rating: 4.75,
    description:
      "Cool-weather highlands, pine forest trails, and specialty coffee workshops.",
    highlights: ["Pine valley sunrise", "Coffee farm workshop", "Waterfall trek"],
    maxGroupSize: 12,
    startDates: ["2026-05-08", "2026-05-22", "2026-06-05"]
  }
];

const blogSeed = [
  {
    title: "7 Sunrise Spots You Should Not Miss In Vietnam",
    excerpt:
      "From cloud seas in Sapa to golden beaches in Da Nang, these sunrise points redefine your mornings.",
    content:
      "Travelers often underestimate how much a sunrise can shape a trip. In Sapa, high viewpoints reveal rolling fog over terraced hills. Da Nang offers calm water and long horizon lines for beach photography. In Da Lat, pine forests carry a misty glow that feels cinematic. Plan early starts, carry a light jacket, and reserve a local transport option in advance.",
    coverImage:
      "https://images.unsplash.com/photo-1482192505345-5655af888cc4?auto=format&fit=crop&w=1200&q=80",
    tags: ["sunrise", "vietnam", "planning"],
    location: "Vietnam"
  },
  {
    title: "How To Choose The Perfect Tour For Your Group",
    excerpt:
      "A practical guide to balancing pace, budget, food preferences, and comfort for every traveler.",
    content:
      "Start with your group's energy level. If half of the team likes adventure while others want relaxation, pick a destination with optional activities. Compare transport time, meal inclusions, and hidden fees. Ask for cancellation rules and weather backup plans before payment. Smart planning makes every person feel included.",
    coverImage:
      "https://images.unsplash.com/photo-1503220317375-aaad61436b1b?auto=format&fit=crop&w=1200&q=80",
    tags: ["tips", "group-travel"],
    location: "Travel Tips"
  },
  {
    title: "A Foodie Route Through Hoi An In 24 Hours",
    excerpt:
      "Build the perfect day around local noodles, hidden cafes, and old-town street snacks.",
    content:
      "Morning is ideal for noodle shops with fresh herbs and rich broth. Midday is for coffee houses tucked in yellow alleyways. At sunset, move closer to the river and sample small grilled snacks from family-run stalls. Keep cash ready and travel with an empty backpack for local souvenirs.",
    coverImage:
      "https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=1200&q=80",
    tags: ["food", "hoi-an", "local-experience"],
    location: "Hoi An"
  },
  {
    title: "Packing List For A 4-Day Coastal Escape",
    excerpt:
      "Pack light but smart with this compact checklist for beach and city activities.",
    content:
      "Choose breathable clothing, one pair of walkable sandals, and a compact rain layer. Bring reef-safe sunscreen, reusable bottle, power adapter, and dry bag for boat activities. Save space by rolling clothes and using one neutral color palette. A small medical kit prevents minor issues from disrupting the itinerary.",
    coverImage:
      "https://images.unsplash.com/photo-1476514525535-07fb3b4ae5f1?auto=format&fit=crop&w=1200&q=80",
    tags: ["packing", "coastal", "guide"],
    location: "Beach Destinations"
  }
];

const postSeed = [
  {
    content:
      "Vừa đi tour Sapa 4N3D tuần rồi, cảnh mây buổi sáng cực kỳ đáng tiền. Mọi người nên mang giày bám tốt vì có đoạn leo đồi.",
    image:
      "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=1200&q=80",
    tags: ["sapa", "reviewtour", "kinhnghiem"]
  },
  {
    content:
      "Team mình đang lên kế hoạch đi Đà Nẵng cuối tháng, có ai gợi ý quán hải sản giá ổn gần biển Mỹ Khê không?",
    image: "",
    tags: ["danang", "hoidap", "amthuc"]
  },
  {
    content:
      "Chia sẻ checklist cá nhân cho chuyến biển 3 ngày: kem chống nắng, túi chống nước, pin sạc dự phòng và áo khoác mỏng.",
    image:
      "https://images.unsplash.com/photo-1493558103817-58b2924bce98?auto=format&fit=crop&w=1200&q=80",
    tags: ["packing", "tips", "beachtrip"]
  }
];

const seedDatabase = async () => {
  await connectDB();

  await mongoose.connection.dropDatabase();

  const admin = await User.create({
    name: "Admin",
    email: "admin@travelglow.com",
    password: "Admin@123",
    role: "admin",
    bio: "Travel Glow administrator and blog editor."
  });

  const user = await User.create({
    name: "Travel Guest",
    email: "guest@travelglow.com",
    password: "Guest@123",
    role: "user",
    bio: "Yeu du lich, thich review dia diem moi."
  });

  const tours = await Tour.insertMany(
    tourSeed.map((tour) => ({
      ...tour,
      createdBy: admin._id
    }))
  );

  await Blog.insertMany(
    blogSeed.map((blog) => ({
      ...blog,
      author: admin._id
    }))
  );

  await Booking.create({
    user: user._id,
    tour: tours[0]._id,
    travelDate: new Date("2026-05-18"),
    guests: 2,
    totalPrice: tours[0].price * 2,
    notes: "Need airport pickup support.",
    status: "confirmed"
  });

  await Post.insertMany([
    {
      ...postSeed[0],
      author: user._id,
      likesCount: 2
    },
    {
      ...postSeed[1],
      author: user._id,
      likesCount: 1
    },
    {
      ...postSeed[2],
      author: admin._id,
      likesCount: 3
    }
  ]);

  const supportConversation = await Conversation.create({
    participants: [admin._id, user._id],
    createdBy: admin._id
  });

  const firstSupportMessage = await Message.create({
    conversation: supportConversation._id,
    sender: user._id,
    recipient: admin._id,
    text: "Hi admin, I want to confirm if airport pickup is available for my upcoming Sapa booking."
  });

  const secondSupportMessage = await Message.create({
    conversation: supportConversation._id,
    sender: admin._id,
    recipient: user._id,
    text: "Hello! Yes, airport pickup is available. Please share your arrival time and we will lock it in for you."
  });

  supportConversation.lastMessageAt = secondSupportMessage.createdAt || firstSupportMessage.createdAt || new Date();
  await supportConversation.save();

  await Notification.insertMany([
    {
      user: user._id,
      actor: admin._id,
      type: "chat.message",
      title: "New chat message",
      body: "Admin replied to your support conversation.",
      category: "chat",
      link: "/dashboard",
      metadata: {
        conversationId: String(supportConversation._id),
        messageId: String(secondSupportMessage._id)
      }
    },
    {
      user: admin._id,
      actor: user._id,
      type: "booking.created",
      title: "New booking request",
      body: "Travel Guest created a booking that may require manual review.",
      category: "booking",
      link: "/admin",
      metadata: {
        bookingStatus: "confirmed",
        conversationId: String(supportConversation._id)
      }
    },
    {
      user: user._id,
      type: "system.welcome",
      title: "Welcome to Travel Glow",
      body: "Explore tours, bookings, and community updates from your dashboard.",
      category: "system",
      isRead: true,
      link: "/dashboard",
      metadata: {}
    }
  ]);

  return {
    adminEmail: "admin@travelglow.com",
    userEmail: "guest@travelglow.com",
    supportConversationId: String(supportConversation._id)
  };
};

if (require.main === module) {
  seedDatabase()
    .then(async () => {
      console.log("Seed completed.");
      console.log("Admin login: admin@travelglow.com / Admin@123");
      console.log("User login: guest@travelglow.com / Guest@123");
      await mongoose.connection.close();
      process.exit(0);
    })
    .catch(async (error) => {
      console.error("Seed failed:", error.message);
      await mongoose.connection.close().catch(() => {});
      process.exit(1);
    });
}

module.exports = { seedDatabase };
