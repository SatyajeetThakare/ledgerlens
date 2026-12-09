import { NextResponse } from "next/server";
import { getRoadmap } from "@/backend/features/registry";

/** Feature roadmap as JSON: phases, features with status, and counts. */
export function GET() {
  return NextResponse.json(getRoadmap());
}
