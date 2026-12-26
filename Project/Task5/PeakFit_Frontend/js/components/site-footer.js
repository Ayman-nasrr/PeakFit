class PFSiteFooter extends HTMLElement {
  connectedCallback() {
    this.innerHTML = `
      <footer class="pf-footer">
        <div class="container pf-footer-inner">
          <a class="pf-footer-brand" href="index.html">PeakFit Sports</a>
          <nav class="pf-footer-links" aria-label="Footer navigation">
            <a href="about.html">About Us</a>
            <a href="contact.html">Contact</a>
            <a href="faq.html">FAQ</a>
            <a href="privacy.html">Privacy</a>
            <a href="terms.html">Terms</a>
            <a href="returns.html">Returns &amp; Refunds</a>
          </nav>
          <span class="pf-footer-copy">© ${new Date().getFullYear()} PeakFit Sports</span>
        </div>
      </footer>`;
  }
}
customElements.define('pf-site-footer', PFSiteFooter);

