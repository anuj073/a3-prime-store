import { insertPosition, productOrder, validProductNumbers, lockCatalog } from "@/lib/catalog";
import { notify } from "@/lib/push";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { verifyAdmin, adminErrorResponse } from "@/lib/auth";

// Never cache product listings — new/edited products must appear in every
// browser immediately.
export const dynamic = "force-dynamic";

const NO_CACHE = {
  "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0",
  Pragma: "no-cache",
  Expires: "0",
};

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const category = searchParams.get("category");
  const search = searchParams.get("search");
  const featured = searchParams.get("featured");
  const admin = searchParams.get("admin") === "true";

  const where: Record<string, unknown> = {};
  if (admin && !(await verifyAdmin(req))) return adminErrorResponse();
  if (!admin) where.active = true;
  if (category && category !== "all") where.category = category;
  if (featured === "true") where.featured = true;
  if (search) {
    where.OR = [
      { name: { contains: search } },
      { description: { contains: search } },
      { brand: { contains: search } },
    ];
  }

  const products = await db.product.findMany({
    where,
    orderBy: productOrder,
  });

  return NextResponse.json(
    products.map((p) => ({
      ...p,
      images: safeParse(p.images),
    })),
    { headers: NO_CACHE },
  );
}

export async function POST(req: NextRequest) {
  if (!(await verifyAdmin(req))) return adminErrorResponse();

  const body = await req.json();
  const {
    name,
    description,
    price,
    originalPrice,
    category,
    imageUrl,
    images,
    stock,
    unit,
    brand,
    featured,
    active,
    showPrice,
    rating,
  } = body;

  if (!name || price == null) {
    return NextResponse.json({ error: "Name and price are required" }, { status: 400 });
  }

  if (!validProductNumbers(body)) {
    return NextResponse.json({ error: "Invalid position, stock or minimum quantity" }, { status: 400 });
  }
  const product = await db.$transaction(async (tx) => {
    await lockCatalog(tx);
    const position = await insertPosition(tx, body.position);
    return tx.product.create({
      data: {
        name,
        description: description || "",
        price: Number(price),
        originalPrice: originalPrice ? Number(originalPrice) : null,
        category: category || null,
        imageUrl: imageUrl || null,
        images: JSON.stringify(images || (imageUrl ? [imageUrl] : [])),
        stock: stock ?? 0,
        minimumQuantity: body.minimumQuantity ?? 1,
        position,
        unit: unit || null,
        brand: brand || null,
        featured: Boolean(featured),
        active: active !== false,
        showPrice: showPrice != null ? Boolean(showPrice) : true,
        rating: Number(rating) || 0,
      },
    });
  });
  if (product.active) notify("products", product.id, product.name);
  return NextResponse.json({
    ...product,
    images: safeParse(product.images),
  });
}

function safeParse(s: string): string[] {
  try {
    const v = JSON.parse(s);
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}
