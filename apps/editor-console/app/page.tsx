import { EditorConsole } from "@/components/editor-console";
import { UnbuiltWeek } from "@/components/unbuilt-week";
import { loadConsole } from "@/lib/server/workspace-store";

export const dynamic = "force-dynamic";

async function getConsole(week?: string) {
  try {
    return { view: await loadConsole(week), unavailable: false as const };
  } catch (error) {
    // The page shows one blocking message for every cause; the server log names the cause.
    // A driver error can quote the connection string, so it is hidden before logging.
    const describe = (value: unknown) =>
      (value instanceof Error ? value.message : String(value)).replace(
        /postgres(?:ql)?:\/\/\S+/gi,
        "[connection string hidden]",
      );
    const cause = error instanceof Error ? error.cause : undefined;
    console.error(
      `Workspace unavailable: ${describe(error)}${cause ? ` Cause: ${describe(cause)}` : ""}`,
    );
    return { view: null, unavailable: true as const };
  }
}

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ week?: string | string[] }>;
}) {
  const { week } = await searchParams;
  const result = await getConsole(typeof week === "string" ? week : undefined);
  if (!result.unavailable) {
    const { workspace, weeks, issueDate, early } = result.view;
    return workspace ? (
      <EditorConsole key={workspace.build.id} initialWorkspace={workspace} weeks={weeks} />
    ) : (
      <UnbuiltWeek key={issueDate} weeks={weeks} issueDate={issueDate} early={early} />
    );
  }

  return (
    <main className="blocking-state" role="alert">
      <div className="brand-mark">VB</div>
      <p className="overline">Production unavailable</p>
      <h1>The editor console could not load its PostgreSQL workspace.</h1>
      <p>
        Editing and submission are blocked. No browser fixture was loaded and no
        demo submission can be created. Ask the operator to verify the console
        mode, database connection, and schema migrations, then reload this page.
      </p>
    </main>
  );
}
