import type { ActionFunctionArgs, LoaderFunctionArgs, MetaFunction } from "@remix-run/node";
import { json } from "@remix-run/node";
import { Form, useActionData, useLoaderData, useNavigation } from "@remix-run/react";
import { LegalPage, legalConfig } from "../components/LegalPage";
import { EXIT_REASONS, isExitReason } from "../models/email-templates";
import { loadFeedback, parseFeedbackForm, saveFeedback } from "../models/exit-feedback.server";

// Public page behind the "why did you uninstall?" email. The unguessable token
// in the URL is the only credential. Opening the page (or a link scanner
// prefetching it) changes nothing: an answer is saved only on form submit.

export const meta: MetaFunction = () => [{ title: "Tell us why · Bookwell" }, { name: "robots", content: "noindex,nofollow" }];

export async function loader({ params, request }: LoaderFunctionArgs) {
  const row = await loadFeedback(params.token ?? "");
  const r = new URL(request.url).searchParams.get("r");
  return json({
    ...legalConfig(),
    valid: Boolean(row),
    firstName: row?.firstName ?? null,
    answered: Boolean(row?.submittedAt),
    reason: row?.reason ?? (isExitReason(r) ? r : "other"),
    comment: row?.comment ?? "",
  });
}

export async function action({ params, request }: ActionFunctionArgs) {
  const token = params.token ?? "";
  const row = await loadFeedback(token);
  if (!row) return json({ ok: false as const, error: "This link isn't valid any more." }, { status: 404 });
  const parsed = parseFeedbackForm(await request.formData());
  if (!parsed) return json({ ok: false as const, error: "Please pick a reason first." }, { status: 400 });
  await saveFeedback(token, parsed.reason, parsed.comment);
  return json({ ok: true as const });
}

const CSS = `
  .fb label.opt { display:flex; gap:10px; align-items:center; padding:12px 14px; margin:8px 0; border:1.5px solid #d9d9f3; border-radius:10px; background:#fff; cursor:pointer; font-weight:600; color:#2a2970; }
  .fb label.opt:has(input:checked) { border-color:#4b4bc8; background:#f4f4ff; }
  .fb textarea { width:100%; box-sizing:border-box; min-height:130px; padding:12px 14px; border:1.5px solid #d9d9f3; border-radius:10px; font:inherit; resize:vertical; }
  .fb textarea:focus { outline:2px solid #4b4bc8; border-color:#4b4bc8; }
  .fb button { margin-top:14px; padding:13px 26px; border:0; border-radius:10px; background:#4b4bc8; color:#fff; font:inherit; font-weight:700; cursor:pointer; }
  .fb button[disabled] { opacity:.6; cursor:default; }
  .fb .err { color:#b42318; font-weight:600; }
`;

export default function Feedback() {
  const d = useLoaderData<typeof loader>();
  const result = useActionData<typeof action>();
  const busy = useNavigation().state !== "idle";

  if (!d.valid) {
    return (
      <LegalPage title="This link isn't valid" email={d.email}>
        <p>The feedback link has expired or was copied incorrectly. If you'd still like to tell us why you left, just reply to the email we sent.</p>
      </LegalPage>
    );
  }
  if (result?.ok) {
    return (
      <LegalPage title="Thank you" email={d.email}>
        <p>That helps a lot. I read every answer personally and it goes straight into what gets fixed next.</p>
        <p className="muted">If you'd like to talk it through, reply to the email and I'll get back to you.</p>
      </LegalPage>
    );
  }
  return (
    <LegalPage title={d.firstName ? `Thanks, ${d.firstName}. What went wrong?` : "What went wrong?"} email={d.email}>
      <style dangerouslySetInnerHTML={{ __html: CSS }} />
      <p>I'm sorry Bookwell didn't work out. Your honest answer is the fastest way for me to fix it.</p>
      <Form method="post" className="fb">
        <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
          <legend style={{ fontWeight: 700, marginBottom: 4 }}>Main reason</legend>
          {EXIT_REASONS.map((r) => (
            <label key={r.key} className="opt">
              <input type="radio" name="reason" value={r.key} defaultChecked={d.reason === r.key} />
              {r.label}
            </label>
          ))}
        </fieldset>
        <p style={{ margin: "18px 0 6px", fontWeight: 700 }}>Anything else you'd like to tell me? (optional)</p>
        <textarea name="comment" maxLength={2000} defaultValue={d.comment} placeholder="What were you trying to do, and what got in the way?" />
        {result && !result.ok && <p className="err">{result.error}</p>}
        <button type="submit" disabled={busy}>{busy ? "Sending…" : d.answered ? "Update my answer" : "Send feedback"}</button>
      </Form>
    </LegalPage>
  );
}
