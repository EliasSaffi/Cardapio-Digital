import { env } from "cloudflare:workers";
import { handleAPI } from "../../../lib/api";
export const dynamic = "force-dynamic";
export async function GET(request: Request) {
  return handleAPI(request, env as any);
}
export async function POST(request: Request) {
  return handleAPI(request, env as any);
}
export async function DELETE(request: Request) {
  return handleAPI(request, env as any);
}
