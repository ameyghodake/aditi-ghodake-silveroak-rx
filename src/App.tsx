import { useState } from "react";

const legacyUrl = new URL("./legacy.html", document.baseURI).toString();

export default function App() {
  const [failed, setFailed] = useState(false);

  return (
    <main className="legacy-host" aria-label="Silver Oak Dental Clinic application">
      {failed ? (
        <section className="legacy-error" role="alert">
          <h1>Prescription desk could not be loaded</h1>
          <p>Your existing patient data has not been changed. Try opening the preserved application directly.</p>
          <a href={legacyUrl}>Open the existing prescription desk</a>
        </section>
      ) : (
        <iframe
          className="legacy-frame"
          src={legacyUrl}
          title="Silver Oak Dental Clinic prescription desk"
          allow="clipboard-read; clipboard-write"
          onError={() => setFailed(true)}
        />
      )}
    </main>
  );
}