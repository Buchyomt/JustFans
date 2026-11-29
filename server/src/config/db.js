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
      // Synchronize creator pricing, socials, and tiers
      for (const mu of mockUsers.filter(u => u.role === 'creator')) {
        await MongoUser.updateOne(
          { id: mu.id },
          {
            $set: {
              monthlyPrice: mu.monthlyPrice || 90.00,
              vipPrice: mu.vipPrice || 180.00,
              socials: mu.socials,
              tiers: mu.tiers
            }
          }
        );
      }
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

    // Explicitly update Nicole's recent number-title video post to seductive and erotic title & caption
    const eroticTitle = "😈 Nicole's Dripping Wet 9\" TS Cock Play & Anal Fantasy 💦 [UNCENSORED 4K]";
    const eroticCaption = "Babe, I was so horny tonight I couldn't stop playing with my fat 9-inch cock and tight little ass until I was completely soaked and trembling... 💦 Watch me stroke, tease, and moan your name in raw 4K quality! 😈 Grab the Short Preview Cut ($60) or unlock the Full Uncut 4K Long Session ($100) now! DM me directly on Telegram (@tshaylanikki) or Instagram (@shaylancls0) for CashApp / Crypto payment 💕";
    
    await MongoPost.updateMany(
      { $or: [{ id: 'post-vid-1795855812198' }, { title: /2026.*09.*25/ }] },
      {
        $set: {
          title: eroticTitle,
          caption: eroticCaption,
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
        { $or: [{ title: /2026.*09.*25/ }, { videoUrl: /video-1795990751476/ }] },
        {
          $set: {
            title: eroticTitle,
            description: eroticCaption,
            shortPrice: 60.00,
            longPrice: 100.00,
            priceToUnlock: 60.00,
            isLocked: true
          }
        }
      );
    } catch (_vidErr) {}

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
