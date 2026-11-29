import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import "@astryxdesign/core/reset.css";
import "@astryxdesign/core/astryx.css";
import "@astryxdesign/theme-neutral/theme.css";
import "./web.css";
import ButtonGallery from "./ButtonGallery";
import { LayerProvider } from "@astryxdesign/core/Layer";
import { Theme } from "@astryxdesign/core/theme";
import { neutralTheme } from "@astryxdesign/theme-neutral/built";
import AccountDemo from "./AccountDemo";
import ReportScheduler from "./ReportScheduler";
import SupportInbox from "./SupportInbox";
import Card from "./Card";
import ConnectedAccount from "./ConnectedAccount";

const currentDemo = () =>
  new URLSearchParams(window.location.search).get("demo");

function WebDemo() {
  const [demo, setDemo] = useState(currentDemo);
  useEffect(() => {
    const onPopState = () => setDemo(currentDemo());
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  function navigate(next) {
    const url = new URL(window.location.href);
    if (next) url.searchParams.set("demo", next);
    else url.searchParams.delete("demo");
    window.history.pushState(null, "", url);
    setDemo(next);
  }

  if (demo === "gallery") return <ButtonGallery />;
  if (demo === "card") return <Card />;
  if (demo === "connectedaccount") return <ConnectedAccount />;
  if (demo === "inbox")
    return (
      <Theme theme={neutralTheme}>
        <div
          style={{
            height: "100dvh",
            backgroundColor: "var(--color-background-surface)",
          }}
        >
          <SupportInbox />
        </div>
      </Theme>
    );
  const reports = demo === "reports";
  return (
    <Theme theme={neutralTheme}>
      <div hidden={reports}>
        <AccountDemo onOpenScheduler={() => navigate("reports")} />
      </div>
      {reports && (
        <LayerProvider>
          <ReportScheduler onClose={() => navigate(null)} />
        </LayerProvider>
      )}
    </Theme>
  );
}

createRoot(document.getElementById("root")).render(<WebDemo />);
