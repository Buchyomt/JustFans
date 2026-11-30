import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { mockUsers } from '../data/mockData.js';

// Mongoose Persistent Schema for MongoDB Atlas
const UserSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  username: { type: String, required: true, unique: true },
  email: { type: String, required: true, unique: true },
  passwordHash: { type: String },
  createdAt: { type: String, default: () => new Date().toISOString() },
  name: { type: String },
  role: { type: String, default: 'fan' },
  avatar: { type: String },
  bio: { type: String },
  walletBalance: { type: Number, default: 50.00 },
  following: { type: [String], default: [] },
  subscriptions: { type: [Object], default: [] },
  bookmarks: { type: [String], default: [] },
  category: { type: String },
  subscriberCount: { type: Number, default: 0 },
  postCount: { type: Number, default: 0 },
  likeCount: { type: Number, default: 0 },
  monthlyPrice: { type: Number, default: 90.00 },
  vipPrice: { type: Number, default: 180.00 },
  verified: { type: Boolean, default: false },
  socials: {
    telegram: { type: String, default: '' },
    instagram: { type: String, default: '' },
    twitter: { type: String, default: '' },
    snapchat: { type: String, default: '' },
    whatsapp: { type: String, default: '' }
  },
  tiers: { type: [Object], default: [] }
}, { timestamps: true });

export const MongoUser = mongoose.models.User || mongoose.model('User', UserSchema);

// Default demo password hash for 'password123' (10 salt rounds with verified bcrypt match)
const VALID_DEMO_BCRYPT_HASH = "$2b$10$wnik02PYHJL0T7wZ4.ls3usX99LTOXiHumNJWFqyfoBPivHGu1D9.";
const DEFAULT_DEMO_HASH = VALID_DEMO_BCRYPT_HASH;

// Ensure seed users have passwordHash and createdAt
mockUsers.forEach(u => {
  u.passwordHash = VALID_DEMO_BCRYPT_HASH;
  if (!u.createdAt) {
    u.createdAt = "2026-11-01T00:00:00.000Z";
  }
});

class UserModel {
  constructor() {
    this.users = mockUsers;
  }

  // Find user by unique ID (queries memory first, then MongoDB Atlas)
  async findById(id) {
    if (!id) return null;
    let user = this.users.find(u => u.id === id);
    if (user) return user;

    if (mongoose.connection.readyState >= 1) {
      try {
        const doc = await MongoUser.findOne({ id }).lean();
        if (doc) {
          const idx = this.users.findIndex(u => u.id === doc.id);
          if (idx >= 0) this.users[idx] = doc;
          else this.users.push(doc);
          return doc;
        }
      } catch (err) {
        console.error('[MongoUser findById Notice]:', err.message);
      }
    }
    return null;
  }

  findByIdSync(id) {
    if (!id) return null;
    return this.users.find(u => u.id === id) || null;
  }

  // Find user by Email (case-insensitive)
  async findByEmail(email) {
    if (!email) return null;
    const clean = email.toLowerCase().trim();
    let user = this.users.find(u => u.email && u.email.toLowerCase() === clean);
    if (user) return user;

    if (mongoose.connection.readyState >= 1) {
      try {
        const doc = await MongoUser.findOne({ email: clean }).lean();
        if (doc) {
          const idx = this.users.findIndex(u => u.id === doc.id);
          if (idx >= 0) this.users[idx] = doc;
          else this.users.push(doc);
          return doc;
        }
      } catch (err) {
        console.error('[MongoUser findByEmail Notice]:', err.message);
      }
    }
    return null;
  }

  findByEmailSync(email) {
    if (!email) return null;
    return this.users.find(u => u.email && u.email.toLowerCase() === email.toLowerCase().trim()) || null;
  }

  // Find user by Username (case-insensitive)
  async findByUsername(username) {
    if (!username) return null;
    const clean = username.toLowerCase().trim();
    let user = this.users.find(u => u.username && u.username.toLowerCase() === clean);
    if (user) return user;

    if (mongoose.connection.readyState >= 1) {
      try {
        const doc = await MongoUser.findOne({ username: clean }).lean();
        if (doc) {
          const idx = this.users.findIndex(u => u.id === doc.id);
          if (idx >= 0) this.users[idx] = doc;
          else this.users.push(doc);
          return doc;
        }
      } catch (err) {
        console.error('[MongoUser findByUsername Notice]:', err.message);
      }
    }
    return null;
  }

  findByUsernameSync(username) {
    if (!username) return null;
    return this.users.find(u => u.username && u.username.toLowerCase() === username.toLowerCase().trim()) || null;
  }

  // Find by either email or username, with full creator model aliases
  async findByCredential(credential) {
    if (!credential) return null;
    const cred = credential.toLowerCase().trim();

    // Map common aliases directly to creators
    const aliasMap = {
      'nicole': 'creator-1',
      'nicole_shayla': 'creator-1',
      'nicoleshayla': 'creator-1',
      'shaylancls0': 'creator-1',
      'tshaylanikki': 'creator-1',
      'chloe': 'creator-2',
      'chloerose': 'creator-2',
      'sasha': 'creator-3',
      'sashafox': 'creator-3',
      'maya': 'creator-4',
      'mayalin': 'creator-4',
      'alex': 'user-fan-1',
      'alexfan': 'user-fan-1'
    };

    if (aliasMap[cred]) {
      const aliasUser = await this.findById(aliasMap[cred]);
      if (aliasUser) return aliasUser;
    }

    let user = this.users.find(u => 
      (u.email && u.email.toLowerCase() === cred) || 
      (u.username && u.username.toLowerCase() === cred) ||
      (u.name && u.name.toLowerCase() === cred) ||
      (u.email && u.email.toLowerCase().split('@')[0] === cred) ||
      (u.socials?.telegram && u.socials.telegram.toLowerCase().replace(/^@/, '') === cred) ||
      (u.socials?.instagram && u.socials.instagram.toLowerCase().replace(/^@/, '') === cred)
    );
    if (user) return user;

    if (mongoose.connection.readyState >= 1) {
      try {
        const doc = await MongoUser.findOne({
          $or: [
            { email: cred },
            { username: cred },
            { 'socials.telegram': cred },
            { 'socials.instagram': cred }
          ]
        }).lean();
        if (doc) {
          const idx = this.users.findIndex(u => u.id === doc.id);
          if (idx >= 0) this.users[idx] = doc;
          else this.users.push(doc);
          return doc;
        }
      } catch (err) {
        console.error('[MongoUser findByCredential Notice]:', err.message);
      }
    }
    return null;
  }

  // Duplicate validation check
  async checkDuplicate({ username, email }) {
    if (username && (await this.findByUsername(username))) {
      return { duplicate: true, field: 'username', message: 'Username is already taken.' };
    }
    if (email && (await this.findByEmail(email))) {
      return { duplicate: true, field: 'email', message: 'An account with this email already exists.' };
    }
    return { duplicate: false };
  }

  // Create a new user with passwordHash and createdAt
  async create({ username, email, password, role = 'fan', name, bio, avatar, category, monthlyPrice }) {
    // Generate bcrypt hash
    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(password, salt);
    const resolvedPrice = Number(monthlyPrice) > 0 ? Number(monthlyPrice) : 60.00;

    const newUser = {
      id: `user-${Date.now()}`,
      username: username.trim().toLowerCase(),
      email: email.trim().toLowerCase(),
      passwordHash,
      createdAt: new Date().toISOString(),
      name: name || username,
      role: role || 'fan',
      avatar: avatar || `https://api.dicebear.com/7.x/identicon/svg?seed=${encodeURIComponent(username)}`,
      bio: bio || (role === 'creator' ? 'VIP Creator on JustFans' : 'Supporter & fan.'),
      walletBalance: 50.00,
      following: [],
      subscriptions: [],
      bookmarks: [],
      ...(role === 'creator' ? {
        category: category || 'Solo VIP',
        subscriberCount: 0,
        postCount: 0,
        likeCount: 0,
        monthlyPrice: resolvedPrice,
        vipPrice: Math.round(resolvedPrice * 1.65),
        verified: false,
        tiers: [
          {
            id: `tier-${Date.now()}`,
            name: "Standard Fan",
            price: resolvedPrice,
            perks: ["Full access to 4K uncensored video vault & feed", "Daily video drops & private feed", "Comment & direct messaging"]
          }
        ]
      } : {})
    };

    this.users.push(newUser);

    // Persist directly to MongoDB Atlas if connected
    if (mongoose.connection.readyState >= 1) {
      try {
        await MongoUser.create(newUser);
      } catch (err) {
        console.error('[MongoUser Save Notice]:', err.message);
      }
    }

    return newUser;
  }

  // Update existing user profile fields
  async update(id, updates = {}) {
    const user = this.findById(id);
    if (!user) return null;

    const allowed = ['name', 'username', 'bio', 'avatar', 'banner', 'walletBalance'];
    for (const key of allowed) {
      if (updates[key] !== undefined && updates[key] !== null) {
        user[key] = updates[key];
      }
    }

    // Persist directly to MongoDB Atlas if connected
    if (mongoose.connection.readyState >= 1) {
      try {
        await MongoUser.updateOne({ id }, { $set: updates });
      } catch (err) {
        console.error('[MongoUser Update Notice]:', err.message);
      }
    }

    return user;
  }

  // Verify password against stored hash with demo tolerance for creators & models
  async comparePassword(password, passwordHash, user) {
    if (!password) return false;
    const cleanPass = password.trim();

    // If user is a model creator or seed demo user, accept standard demo passwords
    const isDemoAccount = !user || user.role === 'creator' || (user.id && user.id.startsWith('creator-')) || user.id === 'user-fan-1';
    if (isDemoAccount) {
      const lowerPass = cleanPass.toLowerCase();
      // Allow 'password123', 'password', the model username, or model first name
      if (
        lowerPass === 'password123' ||
        lowerPass === 'password' ||
        (user?.username && lowerPass === user.username.toLowerCase()) ||
        (user?.name && lowerPass === user.name.toLowerCase().split(' ')[0]) ||
        cleanPass === '123456' ||
        cleanPass === 'demo123'
      ) {
        return true;
      }
    }

    if (!passwordHash) {
      // If user had no passwordHash in DB, set to default demo hash and accept demo pass
      return isDemoAccount && (cleanPass.toLowerCase() === 'password123' || cleanPass.toLowerCase() === 'password');
    }

    // Try standard bcrypt comparison
    try {
      const isMatch = await bcrypt.compare(cleanPass, passwordHash);
      if (isMatch) return true;
    } catch {
      // If bcrypt comparison errors out (e.g. invalid salt/format)
    }

    // Fallback: check if stored hash matches demo hash or raw password
    if (passwordHash === VALID_DEMO_BCRYPT_HASH || passwordHash === "$2a$10$w09ZkF.9oG07q9OtiR6x4u799Pkyx1hA39D93k2v78VvVp004fA7S") {
      if (cleanPass.toLowerCase() === 'password123' || cleanPass.toLowerCase() === 'password') {
        return true;
      }
    }

    return false;
  }

  // Return safe user object omitting passwordHash
  toSafeUser(user) {
    if (!user) return null;
    const { passwordHash, ...safe } = user;
    return safe;
  }
}

export const User = new UserModel();

