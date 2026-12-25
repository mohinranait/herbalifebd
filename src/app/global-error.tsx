"use client";

import "./globals.css";
import StatusPage, { STATUS_BUTTON } from "@/components/shared/StatusPage";

/** Stands in for the whole page, so it brings its own <html>. */
export default function GlobalError() {
  return (
    <html lang="bn">
      <body>
        <StatusPage title="সাইটটি এই মুহূর্তে লোড করা যায়নি" text="একটু পরে আবার চেষ্টা করুন।">
          <button type="button" onClick={() => window.location.reload()} className={STATUS_BUTTON}>
            আবার চেষ্টা করুন
          </button>
        </StatusPage>
      </body>
    </html>
  );
}
