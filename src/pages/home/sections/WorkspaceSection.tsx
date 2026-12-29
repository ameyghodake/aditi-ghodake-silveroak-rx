export default function WorkspaceSection({ onOpenPrescription }: { onOpenPrescription: () => void }) {
  return (
    <section className="workspace-section" aria-labelledby="workspace-title">
      <div className="workspace-copy">
        <p className="eyebrow"><span /> FOR THE CLINICAL TEAM</p>
        <h2 id="workspace-title">Carefully prepared.<br/><em>Clearly communicated.</em></h2>
        <p>Access the clinic's prescription workspace to prepare patient prescriptions, preview documents, and manage follow-up records.</p>
        <button className="button-light" onClick={onOpenPrescription}>Go to prescription maker <span aria-hidden="true">↗</span></button>
      </div>
      <div className="workspace-preview" aria-hidden="true">
        <div className="preview-window">
          <div className="preview-toolbar"><span/><span/><span/><b>Silver Oak · Prescription</b></div>
          <div className="preview-body">
            <div className="preview-sidebar"><i/><i/><i/><i/></div>
            <div className="preview-document"><small>SILVER OAK DENTAL CLINIC</small><strong>Prescription</strong><i/><i/><i/><div/></div>
          </div>
        </div>
        <span className="preview-label">CLINICAL WORKSPACE / 02</span>
      </div>
    </section>
  );
}
