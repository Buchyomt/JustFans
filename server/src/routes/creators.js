import express from 'express';
import mongoose from 'mongoose';
import { mockUsers, mockPosts } from '../data/mockData.js';
import { User, MongoUser } from '../models/User.js';
import { Post } from '../models/Post.js';
import { requireAuth, optionalAuth } from '../middleware/auth.js';
import { uploadAvatarMiddleware } from '../middleware/upload.js';
import { saveBase64ImageToGridFS, saveFileToImagesGridFS } from '../utils/imageSaver.js';

const router = express.Router();

// GET /api/creators
router.get('/', async (req, res) => {
  const { category, search } = req.query;
  let creators = mockUsers.filter(u => u.role === 'creator');

  if (mongoose.connection.readyState >= 1) {
    try {
      const dbCreators = await MongoUser.find({ role: 'creator' }).select('-passwordHash').lean();
      if (dbCreators && dbCreators.length > 0) {
        creators = dbCreators;
      }
    } catch (err) {
      console.warn('[GET /creators Mongo Notice]:', err.message);
    }
  }

  if (category && category !== 'All') {
    creators = creators.filter(c => c.category && c.category.toLowerCase().includes(category.toLowerCase()));
  }

  if (search) {
    const q = search.toLowerCase();
    creators = creators.filter(c => 
      c.name.toLowerCase().includes(q) ||
      c.username.toLowerCase().includes(q) ||
      (c.bio && c.bio.toLowerCase().includes(q)) ||
      (c.category && c.category.toLowerCase().includes(q))
    );
  }

  res.json({
    success: true,
    count: creators.length,
    creators
  });
});

// Helper to enrich post with creator info and access rights
const enrichPost = (post, currentUser, creator) => {
  const isSubscribed = currentUser?.subscriptions?.some(s => s.creatorId === post.creatorId);
  const isCreatorSelf = currentUser?.id === post.creatorId;
  const isPurchased = currentUser ? post.unlockedUsers?.includes(currentUser.id) : false;
  const isBookmarked = currentUser?.bookmarks?.includes(post.id);
  const isLiked = currentUser ? (post.likedUsers?.includes(currentUser.id) || false) : false;

  // Free posts (isLocked: false) are always accessible. Locked posts require subscription, purchase, or creator self.
  const hasAccess = !post.isLocked || isSubscribed || isPurchased || isCreatorSelf;

  return {
    ...post,
    hasAccess,
    isSubscribed: Boolean(isSubscribed),
    isBookmarked: Boolean(isBookmarked),
    isLiked: Boolean(isLiked),
    creator: {
      id: creator.id,
      name: creator.name,
      username: creator.username,
      avatar: creator.avatar,
      verified: creator.verified,
      category: creator.category
    }
  };
};

// GET /api/creators/:username
router.get('/:username', optionalAuth, async (req, res) => {
  const { username } = req.params;
  const creator = (await User.findById(username)) || (await User.findByUsername(username)) || mockUsers.find(u => u.role === 'creator' && (u.username?.toLowerCase() === username.toLowerCase() || u.id === username));

  if (!creator) {
    return res.status(404).json({ success: false, message: "Creator not found." });
  }

  const allPosts = await Post.getAll();
  const posts = allPosts.filter(p => p.creatorId === creator.id);
  const currentUser = req.user;
  const isSubscribed = currentUser ? currentUser.subscriptions?.some(s => s.creatorId === creator.id) : false;
  const isFollowing = currentUser ? currentUser.following?.includes(creator.id) : false;

  const enrichedPosts = posts.map(p => enrichPost(p, currentUser, creator));

  res.json({
    success: true,
    creator: {
      ...creator,
      socials: creator.socials || {},
      monthlyPrice: creator.monthlyPrice || 90.00,
      vipPrice: creator.vipPrice || 180.00,
      isSubscribed: Boolean(isSubscribed),
      isFollowing: Boolean(isFollowing),
      postsCount: posts.length
    },
    posts: enrichedPosts
  });
});

// POST /api/creators/:id/follow (PROTECTED)
router.post('/:id/follow', requireAuth, (req, res) => {
  const { id } = req.params;
  const currentUser = req.user;
  if (!currentUser.following) currentUser.following = [];

  const index = currentUser.following.indexOf(id);
  let isFollowing = false;
  if (index > -1) {
    currentUser.following.splice(index, 1);
    isFollowing = false;
  } else {
    currentUser.following.push(id);
    isFollowing = true;
  }

  res.json({
    success: true,
    isFollowing,
    followingCount: currentUser.following.length,
    message: isFollowing ? "Creator followed!" : "Creator unfollowed."
  });
});

// POST /api/creators/avatar (PROTECTED - Upload image file or set URL with GridFS persistence)
router.post('/avatar', requireAuth, uploadAvatarMiddleware, async (req, res) => {
  try {
    let avatarUrl = '';
    if (req.file) {
      avatarUrl = await saveFileToImagesGridFS(req.file);
    } else if (req.body.avatarUrl && req.body.avatarUrl.trim()) {
      const rawUrl = req.body.avatarUrl.trim();
      avatarUrl = rawUrl.startsWith('data:image/')
        ? await saveBase64ImageToGridFS(rawUrl, 'avatar')
        : rawUrl;
    } else {
      return res.status(400).json({ success: false, message: 'Please select an image file or provide an avatarUrl.' });
    }

    req.user.avatar = avatarUrl;
    await User.update(req.user.id, { avatar: avatarUrl });

    return res.json({
      success: true,
      message: 'Profile picture updated successfully!',
      avatar: avatarUrl
    });
  } catch (err) {
    console.error('[Avatar Update Error]:', err);
    return res.status(500).json({ success: false, message: 'Failed to update avatar image.' });
  }
});

// PUT or POST /api/creators/socials (PROTECTED) - Update social media handles and prices
const handleUpdateSocials = async (req, res) => {
  try {
    const { telegram, instagram, twitter, snapchat, whatsapp, monthlyPrice, vipPrice, bio } = req.body;
    const currentUser = req.user;

    if (!currentUser.socials) currentUser.socials = {};

    currentUser.socials = {
      telegram: telegram !== undefined ? telegram.trim().replace(/^@/, '') : (currentUser.socials.telegram || ''),
      instagram: instagram !== undefined ? instagram.trim().replace(/^@/, '') : (currentUser.socials.instagram || ''),
      twitter: twitter !== undefined ? twitter.trim().replace(/^@/, '') : (currentUser.socials.twitter || ''),
      snapchat: snapchat !== undefined ? snapchat.trim() : (currentUser.socials.snapchat || ''),
      whatsapp: whatsapp !== undefined ? whatsapp.trim() : (currentUser.socials.whatsapp || '')
    };

    const updates = { socials: currentUser.socials };

    if (monthlyPrice !== undefined) {
      currentUser.monthlyPrice = Number(monthlyPrice) || 90.00;
      updates.monthlyPrice = currentUser.monthlyPrice;
    }
    if (vipPrice !== undefined) {
      currentUser.vipPrice = Number(vipPrice) || 180.00;
      updates.vipPrice = currentUser.vipPrice;
    }
    if (bio !== undefined) {
      currentUser.bio = bio.trim();
      updates.bio = currentUser.bio;
    }

    // Sync in-memory creator entry
    const creator = mockUsers.find(u => u.id === currentUser.id);
    if (creator) {
      creator.socials = currentUser.socials;
      if (updates.monthlyPrice) creator.monthlyPrice = updates.monthlyPrice;
      if (updates.vipPrice) creator.vipPrice = updates.vipPrice;
      if (updates.bio) creator.bio = updates.bio;
    }

    if (mongoose.connection.readyState >= 1) {
      try {
        await MongoUser.updateOne({ id: currentUser.id }, { $set: updates });
      } catch (e) {
        console.warn('[MongoUser socials update warning]:', e.message);
      }
    }

    return res.json({
      success: true,
      message: "Social media handles and pricing updated successfully!",
      socials: currentUser.socials,
      user: currentUser
    });
  } catch (err) {
    console.error('[Update Socials Error]:', err);
    return res.status(500).json({ success: false, message: "Failed to update social handles." });
  }
};

router.put('/socials', requireAuth, handleUpdateSocials);
router.post('/socials', requireAuth, handleUpdateSocials);

export default router;
