import { S3Client, HeadBucketCommand, HeadObjectCommand, PutObjectCommand, GetObjectCommand, DeleteObjectCommand, ListObjectsV2Command } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { createHash } from 'node:crypto';

export function createR2Storage(config) {
  const client = new S3Client({ region: config.r2.region, endpoint: config.r2.endpoint, forcePathStyle: true, credentials: { accessKeyId: config.r2.accessKeyId, secretAccessKey: config.r2.secretAccessKey } });
  const bucket = config.r2.bucket;
  let writeQueue = Promise.resolve();
  async function storageBytes(additionalBytes = 0) {
    let bytes = 0; let token;
    do {
      const page = await client.send(new ListObjectsV2Command({ Bucket: bucket, ContinuationToken: token }));
      bytes += (page.Contents ?? []).reduce((sum, object) => sum + (object.Size ?? 0), 0);
      token = page.NextContinuationToken;
      if (bytes + additionalBytes > config.storageLimitBytes) throw Object.assign(new Error('ARI demo storage quota exceeded.'), { status: 507 });
    } while (token);
    return bytes;
  }
  function serializeWrite(task) {
    const next = writeQueue.then(task, task);
    writeQueue = next.then(() => undefined, () => undefined);
    return next;
  }
  return {
    async verifyBucket() { await client.send(new HeadBucketCommand({ Bucket: bucket })); return true; },
    async put(key, body, metadata = {}) {
      return serializeWrite(async () => {
        const data = Buffer.from(body); const checksum = createHash('sha256').update(data).digest('hex');
        let previousSize = 0;
        try { previousSize = (await client.send(new HeadObjectCommand({ Bucket: bucket, Key: key }))).ContentLength ?? 0; }
        catch (error) { if (!['NotFound', 'NoSuchKey', '404'].includes(error?.name) && error?.$metadata?.httpStatusCode !== 404) throw error; }
        await storageBytes(Math.max(0, data.length - previousSize));
        const requestedContentType = typeof metadata.contentType === 'string' ? metadata.contentType.toLowerCase() : '';
        const inferredContentType = key.endsWith('.mp3') ? 'audio/mpeg' : key.endsWith('.wav') ? 'audio/wav' : key.endsWith('.png') ? 'image/png' : key.endsWith('.webp') ? 'image/webp' : key.endsWith('.jpg') || key.endsWith('.jpeg') ? 'image/jpeg' : 'audio/mp4';
        const contentType = requestedContentType || inferredContentType;
        if (contentType.startsWith('image/') && !['image/jpeg','image/png','image/webp'].includes(contentType)) throw new Error('R2 image content type is not supported.');
        const { contentType: _contentType, ...customMetadata } = metadata;
        await client.send(new PutObjectCommand({ Bucket: bucket, Key: key, Body: data, ContentLength: data.length, ContentType: contentType, Metadata: { ...customMetadata, sha256: checksum } }));
        return { key, checksum, bytes: data.length };
      });
    },
    async verify(key, checksum) {
      const response = await client.send(new GetObjectCommand({ Bucket: bucket, Key: key }));
      const body = Buffer.from(await response.Body.transformToByteArray());
      const actual = createHash('sha256').update(body).digest('hex');
      if (actual !== checksum) throw new Error('R2 object checksum verification failed.');
      return { body, checksum: actual };
    },
    async signedReadUrl(key, expiresIn = 300) { return getSignedUrl(client, new GetObjectCommand({ Bucket: bucket, Key: key }), { expiresIn }); },
    async head(key) { return client.send(new HeadObjectCommand({ Bucket: bucket, Key: key })); },
    async assertCapacity(additionalBytes = 0) {
      return storageBytes(additionalBytes);
    },
    async remove(key) { await client.send(new DeleteObjectCommand({ Bucket: bucket, Key: key })); },
    async enforceStorageLimit() {
      let bytes = 0; let token;
      do { const page = await client.send(new ListObjectsV2Command({ Bucket: bucket, ContinuationToken: token })); bytes += (page.Contents ?? []).reduce((sum, object) => sum + (object.Size ?? 0), 0); token = page.NextContinuationToken; if (bytes > config.storageLimitBytes) throw new Error('ARI demo storage quota exceeded.'); } while (token);
      return bytes;
    },
  };
}
