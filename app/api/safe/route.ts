
import { NextResponse } from "next/server";
import { z } from "zod";

import { calculateSafeRoutes } from "@/lib/server/services/safe-route-service";

const coordinateSchema = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
});

const requestSchema = z.object({
  start: coordinateSchema,
  destination: coordinateSchema,
});

export async function POST(req: Request) {
  try {
    const body = await req.json();

    const parsed = requestSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Invalid start or destination coordinates.",
          details: parsed.error.flatten(),
        },
        { status: 400 }
      );
    }

    const { start, destination } = parsed.data;

    const result = await calculateSafeRoutes(
      start,
      destination
    );

    return NextResponse.json(result);
  } catch (error) {
    console.error("Safe route API error:", error);

    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Could not calculate safe routes.",
      },
      { status: 500 }
    );
  }
}
