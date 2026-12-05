import type { Instrumentation } from "next";

// Every server error as one structured line, so it's easy to find and alert on in Vercel
// (Logs / Observability → filter "[server-error]"). The query string is left out: it can hold
// search terms. The digest matches the code shown to the user on the error page.
export const onRequestError: Instrumentation.onRequestError = async (err, request, context) => {
  const error = err instanceof Error ? err : new Error(String(err));
  const digest = typeof err === "object" && err !== null && "digest" in err ? String((err as { digest: unknown }).digest) : undefined;
  console.error(
    "[server-error]",
    JSON.stringify({
      message: error.message.slice(0, 500),
      digest,
      method: request.method,
      path: request.path.split("?")[0],
      route: context.routePath,
      kind: context.routeType,
      stack: error.stack?.split("\n").slice(0, 6).join("\n"),
    }),
  );
};
