const CHUNK_SIZE = 1.5 * 1024 * 1024; // 1.5MB per chunk (safely below Vercel's 4.5MB limit)
const DIRECT_LIMIT = 3 * 1024 * 1024; // 3MB threshold for direct upload

/**
 * Uploads a video file permanently to MongoDB Atlas GridFS.
 * Automatically uses chunked upload for files > 3MB so large videos succeed on Vercel Serverless.
 */
export const uploadVideoToServer = async (file, authFetch, onProgress) => {
  if (!file) throw new Error('No video file selected.');

  // 1. Fast single-request path for small videos (<= 3MB)
  if (file.size <= DIRECT_LIMIT) {
    try {
      if (onProgress) onProgress(30);
      const formData = new FormData();
      formData.append('video', file);
      const res = await authFetch('/api/videos/upload-file', {
        method: 'POST',
        body: formData
      });
      if (res.ok) {
        const data = await res.json();
        if (data.success && data.videoUrl) {
          if (onProgress) onProgress(100);
          return data;
        }
      }
    } catch (err) {
      console.warn('Direct video upload fallback to chunked:', err);
    }
  }

  // 2. Chunked upload path for larger videos (> 3MB) or fallback
  const totalChunks = Math.max(1, Math.ceil(file.size / CHUNK_SIZE));
  const uploadId = `vid-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;

  for (let chunkIndex = 0; chunkIndex < totalChunks; chunkIndex++) {
    const start = chunkIndex * CHUNK_SIZE;
    const end = Math.min(file.size, start + CHUNK_SIZE);
    const chunkBlob = file.slice(start, end);

    const chunkForm = new FormData();
    chunkForm.append('uploadId', uploadId);
    chunkForm.append('chunkIndex', String(chunkIndex));
    chunkForm.append('chunk', chunkBlob, `chunk-${chunkIndex}`);

    const chunkRes = await authFetch('/api/videos/upload-chunk', {
      method: 'POST',
      body: chunkForm
    });
    const chunkData = await chunkRes.json();
    if (!chunkRes.ok || !chunkData.success) {
      throw new Error(chunkData.message || `Failed uploading chunk ${chunkIndex + 1}/${totalChunks}`);
    }

    if (onProgress) {
      onProgress(Math.round(((chunkIndex + 1) / totalChunks) * 90));
    }
  }

  const completeRes = await authFetch('/api/videos/complete-chunk-upload', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      uploadId,
      totalChunks,
      originalName: file.name,
      mimeType: file.type || 'video/mp4'
    })
  });
  const completeData = await completeRes.json();
  if (!completeRes.ok || !completeData.success || !completeData.videoUrl) {
    throw new Error(completeData.message || 'Failed to finalize video upload.');
  }

  if (onProgress) onProgress(100);
  return completeData;
};
