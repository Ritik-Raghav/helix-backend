import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";

const ALREADY_EXISTS = new Set(["PreconditionFailed", "ConditionalRequestConflict"]);

export function createS3Driver({ bucket, prefix = "", region, endpoint, accessKeyId, secretAccessKey }) {
  const client = new S3Client({
    region,
    ...(endpoint ? { endpoint, forcePathStyle: true } : {}),
    ...(accessKeyId ? { credentials: { accessKeyId, secretAccessKey } } : {}),
  });

  const objectKey = (key) => {
    if (!key || key.startsWith("/") || key.split("/").includes("..")) throw new Error("Invalid storage key");
    return `${prefix}${key}`;
  };

  return {
    name: "s3",
    describe: () => `s3 (${bucket}${prefix ? `/${prefix}` : ""}, ${region}${endpoint ? `, ${endpoint}` : ""})`,
    async put(key, bytes, { contentType = "application/octet-stream", cacheControl } = {}) {
      try {
        await client.send(
          new PutObjectCommand({
            Bucket: bucket,
            Key: objectKey(key),
            Body: bytes,
            ContentType: contentType,
            ...(cacheControl ? { CacheControl: cacheControl } : {}),
            IfNoneMatch: "*",
          }),
        );
      } catch (error) {
        if (ALREADY_EXISTS.has(error.name)) {
          const exists = new Error(`Storage key already exists: ${key}`);
          exists.code = "EEXIST";
          throw exists;
        }
        throw error;
      }
    },
    async get(key) {
      const response = await client.send(new GetObjectCommand({ Bucket: bucket, Key: objectKey(key) }));
      return Buffer.from(await response.Body.transformToByteArray());
    },
    async remove(key) {
      await client.send(new DeleteObjectCommand({ Bucket: bucket, Key: objectKey(key) }));
    },
    async exists(key) {
      try {
        await client.send(new HeadObjectCommand({ Bucket: bucket, Key: objectKey(key) }));
        return true;
      } catch (error) {
        if (error.name === "NotFound" || error.$metadata?.httpStatusCode === 404) return false;
        throw error;
      }
    },
  };
}
