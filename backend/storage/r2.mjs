import { S3Client, HeadBucketCommand, PutObjectCommand, GetObjectCommand, DeleteObjectCommand, ListObjectsV2Command } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { createHash } from 'node:crypto';

export function createR2Storage(config) {
  const client = new S3Client({ region: config.r2.region, endpoint: config.r2.endpoint, forcePathStyle: true, credentials: { accessKeyId: config.r2.accessKeyId, secretAccessKey: config.r2.secretAccessKey } });
  const bucket = config.r2.bucket;
  return {
    async verifyBucket() { await client.send(new HeadBucketCommand({ Bucket: bucket })); return true; },
    async put(key, body, metadata = {}) {
      const bytes = Buffer.from(body); const checksum = createHash('sha256').update(bytes).digest('hex');
      await client.send(new PutObjectCommand({ Bucket: bucket, Key: key, Body: bytes, ContentLength: bytes.length, Metadata: { ...metadata, sha256: checksum } }));
      return { key, checksum, bytes: bytes.length };
    },
    async verify(key, checksum) {
      const response = await client.send(new GetObjectCommand({ Bucket: bucket, Key: key }));
      const body = Buffer.from(await response.Body.transformToByteArray());
      const actual = createHash('sha256').update(body).digest('hex');
      if (actual !== checksum) throw new Error('R2 object checksum verification failed.');
      return { body, checksum: actual };
    },
    async signedReadUrl(key, expiresIn = 300) { return getSignedUrl(client, new GetObjectCommand({ Bucket: bucket, Key: key }), { expiresIn }); },
    async remove(key) { await client.send(new DeleteObjectCommand({ Bucket: bucket, Key: key })); },
    async enforceStorageLimit() {
      let bytes = 0; let token;
      do { const page = await client.send(new ListObjectsV2Command({ Bucket: bucket, ContinuationToken: token })); bytes += (page.Contents ?? []).reduce((sum, object) => sum + (object.Size ?? 0), 0); token = page.NextContinuationToken; if (bytes > config.storageLimitBytes) throw new Error('ARI demo storage quota exceeded.'); } while (token);
      return bytes;
    },
  };
}
