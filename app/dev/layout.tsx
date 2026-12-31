import { notFound } from "next/navigation";

// Next.js can't check a layout that may 404, and dev pages don't need instant navigation.
export const instant = false;

/** Pages under /dev exist only while running `pnpm dev`. */
export default function DevLayout({ children }: LayoutProps<"/dev">) {
  if (process.env.NODE_ENV !== "development") notFound();
  return children;
}
