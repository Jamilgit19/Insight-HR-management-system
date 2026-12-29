import { Home, Auth } from "../public";
import Workspace from "../workspace";
import { iso } from "@/lib/model";
export const dynamic = "force-dynamic";
export default async function Page({
  params,
}: {
  params: Promise<{ route?: string[] }>;
}) {
  const [path = "", page = "dashboard"] = (await params).route || [];
  if (["login", "signup", "join"].includes(path)) return <Auth mode={path} />;
  if (path === "app" || path === "demo")
    return <Workspace demo={path === "demo"} initial={page} />;
  return <Home today={iso()} />;
}
