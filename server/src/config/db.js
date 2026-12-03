import mongoose from 'mongoose';
import dns from 'dns';

// Ensure public DNS resolution for Atlas SRV records on local environments if needed
if (!process.env.VERCEL) {
  try {
    dns.setServers(['8.8.8.8', '1.1.1.1']);
  } catch {
    // Ignore if custom DNS fails
  }
}

export const DEFAULT_MONGODB_URI = 'mongodb+srv://buchychristen_db_user:BuchyOMT@cluster0.iz04nvq.mongodb.net/justfans?retryWrites=true&w=majority';

let cachedPromise = null;

// Seed initial data into Atlas if collections are newly created and empty
export const seedInitialData = async () => {
  try {
    const { MongoUser } = await import('../models/User.js');
    const { MongoPost } = await import('../models/Post.js');
    const { MongoThread, MongoMessage } = await import('../models/Message.js');
    const { mockUsers, mockPosts } = await import('../data/mockData.js');

    const userCount = await MongoUser.countDocuments();
    if (userCount === 0) {
      console.log('🌱 [MongoDB Atlas] Seeding default users...');
      await MongoUser.insertMany(mockUsers);
    } else {
      // Synchronize creator pricing, socials, tiers, and valid bcrypt passwordHash for all models and demo accounts
      const validDemoHash = "$2b$10$wnik02PYHJL0T7wZ4.ls3usX99LTOXiHumNJWFqyfoBPivHGu1D9.";
      for (const mu of mockUsers.filter(u => u.role === 'creator')) {
        await MongoUser.updateOne(
          { id: mu.id },
          {
            $set: {
              monthlyPrice: mu.monthlyPrice || 90.00,
              vipPrice: mu.vipPrice || 180.00,
              socials: mu.socials,
              tiers: mu.tiers,
              passwordHash: validDemoHash
            }
          }
        );
      }
      await MongoUser.updateOne(
        { id: 'user-fan-1' },
        { $set: { passwordHash: validDemoHash } }
      );
    }

    const postCount = await MongoPost.countDocuments();
    if (postCount === 0) {
      console.log('🌱 [MongoDB Atlas] Seeding default posts...');
      await MongoPost.insertMany(mockPosts);
    } else {
      // Ensure all seeded posts have their titles, shortPrice ($60), and longPrice ($100) synchronized
      for (const mp of mockPosts) {
        await MongoPost.updateOne(
          { id: mp.id },
          {
            $set: {
              title: mp.title,
              shortPrice: mp.shortPrice || 60.00,
              longPrice: mp.longPrice || 100.00,
              contentType: mp.contentType || 'both'
            }
          }
        );
      }
    }

    // Explicitly update Nicole Shayla's official handles and subscription rates
    await MongoUser.updateOne(
      { id: 'creator-1' },
      {
        $set: {
          'socials.instagram': 'shaylancls0',
          'socials.telegram': 'tshaylanikki',
          'socials.whatsapp': '',
          monthlyPrice: 90.00,
          vipPrice: 180.00
        }
      }
    );

    // Explicitly update Nicole's recent number-title video post to seductive and erotic title & caption and permanent GridFS mediaUrl
    const eroticTitle = "😈 Nicole's Dripping Wet 9\" TS Cock Play & Anal Fantasy 💦 [UNCENSORED 4K]";
    const eroticCaption = "Babe, I was so horny tonight I couldn't stop playing with my fat 9-inch cock and tight little ass until I was completely soaked and trembling... 💦 Watch me stroke, tease, and moan your name in raw 4K quality! 😈 Grab the Short Preview Cut ($60) or unlock the Full Uncut 4K Long Session ($100) now! DM me directly on Telegram (@tshaylanikki) or Instagram (@shaylancls0) for CashApp / Crypto payment 💕";
    const realGridFSVideoUrl = "/api/videos/stream/video-1795855812168-359971415-2026-11-16_09-25-13_0.mp4";

    await MongoPost.updateMany(
      { $or: [{ id: 'post-vid-1795855812198' }, { title: /2026.*09.*25/ }, { title: /Nicole.*Cock Play/ }] },
      {
        $set: {
          title: eroticTitle,
          caption: eroticCaption,
          mediaUrl: realGridFSVideoUrl,
          shortPrice: 60.00,
          longPrice: 100.00,
          priceToUnlock: 60.00,
          isLocked: true,
          contentType: 'both'
        }
      }
    );

    try {
      const { MongoVideo } = await import('../models/Video.js');
      await MongoVideo.updateMany(
        { $or: [{ title: /2026.*09.*25/ }, { videoUrl: /video-1795990751476/ }, { title: /Nicole.*Cock Play/ }] },
        {
          $set: {
            title: eroticTitle,
            description: eroticCaption,
            videoUrl: realGridFSVideoUrl,
            shortPrice: 60.00,
            longPrice: 100.00,
            priceToUnlock: 60.00,
            isLocked: true
          }
        }
      );
    } catch (_vidErr) {}

    // Synchronize realistic fan comments and ratings across Nicole's posts in MongoDB Atlas
    for (const mp of mockPosts.filter(p => p.creatorId === 'creator-1')) {
      await MongoPost.updateOne(
        { id: mp.id },
        {
          $set: {
            title: mp.title,
            caption: mp.caption,
            comments: mp.comments,
            commentsCount: mp.comments.length,
            likes: mp.likes,
            shortPrice: mp.shortPrice || 60.00,
            longPrice: mp.longPrice || 100.00,
            priceToUnlock: mp.priceToUnlock || 60.00,
            contentType: mp.contentType || 'both'
          }
        }
      );
    }

    // Historical messages & thread updates to ensure old pricing ($60/mo) or old handles are replaced
    try {
      const msgsToUpdate = await MongoMessage.find({
        $or: [
          { text: /uni_ques78/ },
          { text: /\$60(\.00)?\/mo/ },
          { text: /VIP60/ }
        ]
      }).lean();

      for (const m of msgsToUpdate) {
        let textUpdated = m.text
          .replace(/uni_ques78/g, 'tshaylanikki')
          .replace(/VIP60/g, 'VIP90')
          .replace(/\$60\.00\/mo/g, '$90.00/mo')
          .replace(/\$60\/mo/g, '$90/mo')
          .replace(/\$60\.00/g, '$90.00');
        await MongoMessage.updateOne({ id: m.id }, { $set: { text: textUpdated } });
      }

      const threadsToUpdate = await MongoThread.find({
        $or: [
          { lastMessage: /uni_ques78/ },
          { lastMessage: /\$60(\.00)?\/mo/ },
          { lastMessage: /VIP60/ }
        ]
      }).lean();

      for (const t of threadsToUpdate) {
        let lastUpdated = t.lastMessage
          .replace(/uni_ques78/g, 'tshaylanikki')
          .replace(/VIP60/g, 'VIP90')
          .replace(/\$60\.00\/mo/g, '$90.00/mo')
          .replace(/\$60\/mo/g, '$90/mo');
        await MongoThread.updateOne({ id: t.id }, { $set: { lastMessage: lastUpdated } });
      }
    } catch (msgSyncErr) {
      console.warn('⚠️ [Message Sync Notice]:', msgSyncErr.message);
    }

    // Clean up any stale ephemeral avatar/banner paths from earlier Vercel uploads
    try {
      const brokenUsers = await MongoUser.find({
        $or: [
          { avatar: /^\/uploads\/(videos\/(avatar|banner)-|avatars\/)/ },
          { banner: /^\/uploads\/(videos\/(avatar|banner)-|avatars\/)/ }
        ]
      }).lean();

      const db = mongoose.connection.db || (mongoose.connection.client ? mongoose.connection.client.db(mongoose.connection.name || 'justfans') : null);
      for (const bu of brokenUsers) {
        const updates = {};
        if (bu.avatar && /^\/uploads\/(videos\/(avatar|banner)-|avatars\/)/.test(bu.avatar)) {
          const fname = bu.avatar.split('/').pop();
          const exists = db ? await db.collection('images.files').countDocuments({ filename: fname }) : 0;
          if (!exists) {
            updates.avatar = bu.id === 'creator-1'
              ? '/FhNtifmVQAEZDgwy.jpg'
              : `https://api.dicebear.com/7.x/identicon/svg?seed=${encodeURIComponent(bu.username || bu.id)}`;
          }
        }
        if (bu.banner && /^\/uploads\/(videos\/(avatar|banner)-|avatars\/)/.test(bu.banner)) {
          const fname = bu.banner.split('/').pop();
          const exists = db ? await db.collection('images.files').countDocuments({ filename: fname }) : 0;
          if (!exists) {
            updates.banner = 'https://images.unsplash.com/photo-1517841905240-472988babdf9?w=1200&auto=format&fit=crop&q=80';
          }
        }
        if (Object.keys(updates).length > 0) {
          await MongoUser.updateOne({ id: bu.id }, { $set: updates });
        }
      }
    } catch (_imgCleanErr) {}

    const threadCount = await MongoThread.countDocuments();
    if (threadCount === 0) {
      console.log('🌱 [MongoDB Atlas] Seeding initial VIP thread...');
      const initThread = {
        id: 'thread_creator-1_user-fan-1',
        participantA: 'creator-1',
        participantB: 'user-fan-1',
        creatorId: 'creator-1',
        fanId: 'user-fan-1',
        lastMessage: "Hey babe! 💕 Welcome to my exclusive VIP chat.",
        lastTimestamp: new Date().toISOString()
      };
      await MongoThread.create(initThread);
      await MongoMessage.create({
        id: `m-init-${Date.now()}`,
        threadId: initThread.id,
        senderId: 'creator-1',
        text: "Hey babe! 💕 Welcome to my exclusive VIP chat. If you're looking to subscribe ($60/mo) and unlock my full uncut 4K video vault, message me right here to get my approved CashApp, Gift Cards, or Crypto details! 😈",
        timestamp: new Date().toISOString()
      });
    }
  } catch (seedErr) {
    console.warn('⚠️ [MongoDB Atlas Seed Warning]:', seedErr.message);
  }
};

export const connectDB = async () => {
  if (mongoose.connection.readyState >= 1) {
    return true;
  }

  const uri = (process.env.MONGODB_URI && process.env.MONGODB_URI.trim()) || DEFAULT_MONGODB_URI;

  if (!cachedPromise) {
    cachedPromise = mongoose.connect(uri.trim(), {
      bufferCommands: true,
      serverSelectionTimeoutMS: 5000,
    }).catch(err => {
      cachedPromise = null;
      throw err;
    });
  }

  try {
    const conn = await cachedPromise;
    console.log(`\n=============================================================`);
    console.log(`🍃 [MongoDB Atlas] Connected Successfully!`);
    console.log(`   Host:     ${conn.connection.host}`);
    console.log(`   Database: ${conn.connection.name}`);
    console.log(`=============================================================`);

    // Ensure collections and seed data exist
    await seedInitialData();

    return true;
  } catch (err) {
    console.error(`\n❌ [MongoDB Connection Error]: ${err.message}`);
    console.log('⚠️  Falling back to local in-memory storage mode.\n');
    return false;
  }
};
