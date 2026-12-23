import { NextRequest, NextResponse } from "next/server";
import { verifyAdmin, adminErrorResponse } from "@/lib/auth";
import sharp from "sharp";
import { v2 as cloudinary } from "cloudinary";

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

export async function POST(req: NextRequest) {
  if (!(await verifyAdmin(req))) return adminErrorResponse();

  const formData = await req.formData();
  const file = formData.get("file");
  if (!(file instanceof File))
    return NextResponse.json({ error: "No file provided" }, { status: 400 });

  if (!["image/png", "image/jpeg", "image/webp"].includes(file.type))
    return NextResponse.json(
      { error: "Choose a JPG, PNG or WebP image" },
      { status: 400 },
    );

  const maxSize = 4 * 1024 * 1024; // 4MB
  if (file.size > maxSize)
    return NextResponse.json(
      { error: "File too large (max 4MB)" },
      { status: 400 },
    );

  const buffer = await sharp(Buffer.from(await file.arrayBuffer()), {
    limitInputPixels: 40000000,
  })
    .rotate()
    .webp({ quality: 87 })
    .toBuffer()
    .catch(() => null);
  if (!buffer)
    return NextResponse.json(
      { error: "Invalid image or too many pixels." },
      { status: 400 },
    );
  try {
    const b64 = `data:image/webp;base64,${buffer.toString("base64")}`;

    const result = await cloudinary.uploader.upload(b64, {
      folder: "a3-prime-store",
      resource_type: "image",
    });

    return NextResponse.json({
      url: result.secure_url,
      publicId: result.public_id,
      originalName: file.name,
      size: result.bytes,
      format: result.format,
    });
  } catch {
    return NextResponse.json(
      {
        error:
          "Failed to upload image. Ensure CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET are set in Vercel environment variables.",
      },
      { status: 500 },
    );
  }
}
