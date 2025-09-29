// middleware.ts
import { clerkMiddleware } from "@clerk/nextjs/server";

export default clerkMiddleware();

// Ensure Clerk runs on all routes except static assets & Next internals
export const config = {
  matcher: [
    /*
     * Skip Next.js internals and static files
     */
    "/((?!_next|.*\\..*).*)",
    "/"
  ],
};
