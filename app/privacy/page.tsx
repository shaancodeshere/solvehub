import Link from 'next/link';
import type { Metadata } from 'next';
import {
  APP_DISPLAY_HOST,
  APP_ORIGIN,
  ENABLE_PUBLIC_AI_SOLVER,
  FEEDBACK_URL,
  SOLVEHUB_LOCAL_STORAGE_KEYS,
  SOLVEHUB_SESSION_STORAGE_KEYS,
} from '@/lib/constants';

export const metadata: Metadata = {
  title: 'Privacy & Data Handling — SolveHub',
  description:
    'How SolveHub processes calculations, stores browser data, uses page-view analytics, and handles external AI processing.',
  alternates: {
    canonical: `${APP_ORIGIN}/privacy`,
  },
};

export default function PrivacyPage() {
  return (
    <main className="flex-1 overflow-y-auto bg-[var(--background)] text-[var(--foreground)]">
      <div className="max-w-3xl mx-auto px-5 sm:px-8 py-8 sm:py-12 space-y-8 font-sans">
        <header className="space-y-3 border-b border-[var(--border)] pb-6">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-mono text-[var(--muted)] hover:text-[var(--foreground)] transition"
          >
            <span>←</span>
            <span>Back to Computational Canvas</span>
          </Link>
          <h1 className="text-2xl sm:text-3xl font-bold font-mono tracking-tight">
            Privacy &amp; Data Handling
          </h1>
          <p className="text-sm text-[var(--muted)] leading-relaxed">
            This notice describes how the current SolveHub beta preview at{' '}
            <span className="font-mono text-[var(--foreground)]">{APP_DISPLAY_HOST}</span>{' '}
            processes, stores, and transmits information. It reflects the current technical
            implementation and is not a formal legal compliance opinion.
          </p>
        </header>

        <section className="space-y-2">
          <h2 className="text-base font-bold font-mono uppercase tracking-wide">
            1. Local-Only Calculation Processing
          </h2>
          <p className="text-sm leading-relaxed text-[var(--foreground)]/90">
            Standard Computational Canvas arithmetic (labels, amounts, expressions, subtotals,
            discounts, taxes, splits, and Calculator Library tools) runs locally inside your
            browser using a deterministic parser. Ordinary calculation inputs are not sent to a
            SolveHub database or analytics service.
          </p>
          <p className="text-sm leading-relaxed text-[var(--muted)]">
            For the current beta pilot, please use <strong>fictional numbers only</strong>. Do not
            enter confidential, personal, or financially sensitive information.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-base font-bold font-mono uppercase tracking-wide">
            2. Browser Storage Inventory
          </h2>
          <p className="text-sm leading-relaxed text-[var(--foreground)]/90">
            SolveHub uses your browser&apos;s built-in storage so your workspace persists after
            closing or refreshing a tab. SolveHub does not maintain a server-side account database
            or use IndexedDB or application cookies. Browser storage is not encrypted by SolveHub
            and may be accessible to anyone using the same browser profile.
          </p>
          <div className="overflow-x-auto rounded-xl border border-[var(--border)] bg-[var(--surface)]">
            <table className="w-full text-left text-xs font-mono">
              <thead className="border-b border-[var(--border)] bg-[var(--surface-subtle)]">
                <tr>
                  <th className="px-3 py-2 font-semibold">Storage</th>
                  <th className="px-3 py-2 font-semibold">Key</th>
                  <th className="px-3 py-2 font-semibold">Purpose</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                <tr>
                  <td className="px-3 py-2">localStorage</td>
                  <td className="px-3 py-2">solvehub_canvas_tabs_v1</td>
                  <td className="px-3 py-2 font-sans">Sheet tab names, IDs, and calculation text.</td>
                </tr>
                <tr>
                  <td className="px-3 py-2">localStorage</td>
                  <td className="px-3 py-2">solvehub_active_canvas</td>
                  <td className="px-3 py-2 font-sans">Active sheet text mirror for quick reload/bridging.</td>
                </tr>
                <tr>
                  <td className="px-3 py-2">localStorage</td>
                  <td className="px-3 py-2">solvehub_canvas_history</td>
                  <td className="px-3 py-2 font-sans">Up to 20 saved sheet snapshots created on Clear.</td>
                </tr>
                <tr>
                  <td className="px-3 py-2">localStorage</td>
                  <td className="px-3 py-2">solvehub_active_calculator_output</td>
                  <td className="px-3 py-2 font-sans">Temporary result bridged from Calculator Library.</td>
                </tr>
                <tr>
                  <td className="px-3 py-2">localStorage</td>
                  <td className="px-3 py-2">solvehub_sidebar_open, theme</td>
                  <td className="px-3 py-2 font-sans">Sidebar open/collapsed and light/dark UI preference.</td>
                </tr>
                <tr>
                  <td className="px-3 py-2">sessionStorage</td>
                  <td className="px-3 py-2">solvehub_booted</td>
                  <td className="px-3 py-2 font-sans">Tracks whether the intro boot screen already ran this session.</td>
                </tr>
              </tbody>
            </table>
          </div>
          <p className="text-xs text-[var(--muted)] font-mono">
            Legacy keys (cleared on Reset All Local Data if present):{' '}
            {SOLVEHUB_LOCAL_STORAGE_KEYS.filter((k) =>
              k === 'solvehub_scratchpad' || k === 'solvehub_mode'
            ).join(', ')}
            . Session keys: {SOLVEHUB_SESSION_STORAGE_KEYS.join(', ')}.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold font-mono uppercase tracking-wide">
            3. Deleting Retained Browser Data
          </h2>
          <ul className="list-disc pl-5 space-y-1.5 text-sm leading-relaxed text-[var(--foreground)]/90">
            <li>
              <strong>Clear current sheet:</strong> Removes text from the active sheet (optionally
              saving a snapshot to History if you confirm).
            </li>
            <li>
              <strong>Clear saved history:</strong> Open <em>History</em> in the Canvas toolbar and
              delete individual entries or use <em>Clear All History</em>.
            </li>
            <li>
              <strong>Reset all SolveHub local data:</strong> Open <em>History</em> and choose{' '}
              <em>Reset Local Data</em> to remove only SolveHub&apos;s{' '}
              <code className="font-mono text-xs">localStorage</code> and{' '}
              <code className="font-mono text-xs">sessionStorage</code> keys, or clear site data in
              your browser settings.
            </li>
          </ul>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold font-mono uppercase tracking-wide">
            4. Analytics &amp; Hosting Infrastructure
          </h2>
          <p className="text-sm leading-relaxed text-[var(--foreground)]/90">
            SolveHub is hosted on <strong>Vercel</strong> and includes{' '}
            <strong>Vercel Web Analytics</strong> (<code className="font-mono text-xs">@vercel/analytics</code>).
            Because analytics are enabled, this application does <strong>not</strong> claim zero
            tracking.
          </p>
          <ul className="list-disc pl-5 space-y-1.5 text-sm leading-relaxed text-[var(--foreground)]/90">
            <li>
              <strong>What Vercel Web Analytics collects:</strong> Standard page-view metadata (URL
              path, referrer, browser/device category, and approximate country derived during
              request processing). SolveHub sends <strong>no custom analytics events</strong> and
              does not attach calculation text, labels, amounts, or totals to analytics payloads.
            </li>
            <li>
              <strong>Hosting logs:</strong> Vercel&apos;s network edge processes standard HTTP
              request data (such as IP address, user-agent, timestamp, and requested path) to serve
              pages and assets.
            </li>
            <li>
              <strong>Fonts:</strong> Web fonts (<code className="font-mono text-xs">Geist</code>{' '}
              and <code className="font-mono text-xs">Geist Mono</code>) are self-hosted by the
              deployment; visiting SolveHub does not trigger runtime requests to Google Fonts.
            </li>
            <li>
              <strong>Retention limitations:</strong> Exact Vercel log and analytics retention
              periods depend on the deployment&apos;s Vercel account plan and configuration, which
              are managed outside this application code.
            </li>
          </ul>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold font-mono uppercase tracking-wide">
            5. External AI Processing
          </h2>
          <p className="text-sm leading-relaxed text-[var(--foreground)]/90">
            Current deployment setting:{' '}
            <strong className="font-mono">
              {ENABLE_PUBLIC_AI_SOLVER ? 'ENABLED (Explicit User Consent Only)' : 'DISABLED FOR BETA PILOT'}
            </strong>
            .
          </p>
          <p className="text-sm leading-relaxed text-[var(--foreground)]/90">
            SolveHub does <strong>not</strong> automatically send canvas text while you type, edit,
            switch tabs, restore history, or open shared links. When external AI solving is enabled
            in a future release, it only runs after you explicitly click a button, review/edit the
            exact text snippet to send, and confirm transmission. Requests are sent to{' '}
            <code className="font-mono text-xs">/api/solve</code>, which may forward the confirmed
            snippet to <strong>Groq</strong> (primary provider) or <strong>Google Gemini</strong>{' '}
            (fallback provider).
          </p>
          <p className="text-sm leading-relaxed text-[var(--muted)]">
            SolveHub does not maintain a shared cross-user server cache of AI queries or responses.
            If AI solving is enabled in the future, retention and training policies for API
            requests depend on the configured Groq and Google Gemini account terms, which must be
            verified independently before enabling public AI access.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold font-mono uppercase tracking-wide">
            6. Sharing, Copying &amp; Exporting
          </h2>
          <ul className="list-disc pl-5 space-y-1.5 text-sm leading-relaxed text-[var(--foreground)]/90">
            <li>
              <strong>Share links:</strong> Encode the active sheet text into the URL fragment (
              <code className="font-mono text-xs">#c=...</code>). URL fragments are not transmitted
              to the server in standard HTTP requests, but <strong>anyone holding the link can
              read the calculation text inside it</strong>. Opening a shared link requires explicit
              confirmation before importing as a new sheet and never triggers external AI requests.
            </li>
            <li>
              <strong>Copy, CSV, TXT &amp; PNG exports:</strong> All copy and download actions are
              generated locally inside your browser on user click. Exported files remain on your
              device unless you choose to share them.
            </li>
          </ul>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold font-mono uppercase tracking-wide">
            7. Currency Rates &amp; Calculation Limits
          </h2>
          <p className="text-sm leading-relaxed text-[var(--foreground)]/90">
            The default display currency is <strong>USD ($)</strong> with US-style number formatting
            (dot decimal separator, comma thousands grouping). Optional currency conversion uses{' '}
            <strong>static illustrative benchmark rates</strong> hardcoded in the application — they
            are <strong>not live exchange rates</strong> and must not be used for financially
            consequential decisions.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold font-mono uppercase tracking-wide">
            8. Feedback &amp; Contact
          </h2>
          {FEEDBACK_URL ? (
            <p className="text-sm leading-relaxed text-[var(--foreground)]/90">
              Verified feedback channel:{' '}
              <a
                href={FEEDBACK_URL}
                className="underline underline-offset-2 font-mono"
                rel={FEEDBACK_URL.startsWith('https://') ? 'noopener noreferrer' : undefined}
              >
                {FEEDBACK_URL}
              </a>
            </p>
          ) : (
            <p className="text-sm leading-relaxed text-[var(--foreground)]/90">
              In-app email feedback links are intentionally disabled during this beta pilot while
              no verified custom domain mailbox is configured. Please share voluntary feedback
              through the public Reddit beta discussion thread where you received this preview link.
            </p>
          )}
        </section>

        <section className="space-y-2 border-t border-[var(--border)] pt-6 text-xs text-[var(--muted)] leading-relaxed">
          <h2 className="text-xs font-bold font-mono uppercase tracking-wide text-[var(--foreground)]">
            Legal &amp; Jurisdiction Note
          </h2>
          <p>
            This page documents technical behaviour for the beta preview and does not represent
            completed legal advice or GDPR/CCPA/regional compliance certification. Applicable
            obligations (such as analytics disclosures, provider data-processing terms, and
            controller identity) require separate founder or qualified legal review prior to any
            broader public launch.
          </p>
        </section>
      </div>
    </main>
  );
}
