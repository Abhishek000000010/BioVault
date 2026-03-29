const original = "ab_cd-123";
const corrupted = Buffer.from(original).toString('base64url');
console.log({ original, corrupted });
