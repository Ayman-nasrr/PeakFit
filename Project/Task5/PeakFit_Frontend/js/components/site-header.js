class PFSiteHeader extends HTMLElement {
  connectedCallback() {
    const currentPage=document.body.dataset.page||"home";
    const navItems=[
      ["home","Home","index.html"],["shop","Shop","products.html"],
      ["gym","Gym & Strength","products.html?category=gym"],
      ["football","Football & Team Sports","products.html?category=football"],
      ["running","Running & Activewear","products.html?category=running"],
      ["about","About","about.html"],["contact","Contact","contact.html"],
      ["account","Customer sign in","login.html"]
    ];
    const navMarkup=navItems.map(([key,label,href])=>{
      const active=(key==="home"&&currentPage==="home")||(key==="shop"&&currentPage==="shop")||
        (key==="account"&&["login","register"].includes(currentPage))||key===currentPage;
      return '<a href="'+href+'" '+(active?'aria-current="page"':"")+'>'+label+"</a>";
    }).join("");

    this.innerHTML=
      '<div class="pf-topbar">TRAIN SMART. SHOP SIMPLE. &nbsp; • &nbsp; SPORTS &amp; FITNESS ESSENTIALS</div>'+
      '<header class="pf-header">'+
        '<div class="container pf-header-main">'+
          '<a class="pf-brand" href="index.html" aria-label="PeakFit Sports home"><img src="assets/images/peakfit-logo.svg" alt="PeakFit Sports" width="260" height="62"></a>'+
          '<form class="pf-search" role="search" aria-label="Search products" data-search-preview>'+
            '<label class="visually-hidden" for="header-search">Search sports and fitness products</label>'+
            '<input id="header-search" type="search" placeholder="Search sports and fitness products..." autocomplete="off" data-header-search>'+
            '<svg class="pf-search-icon" viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.8" stroke="currentColor" stroke-width="1.8"/><path d="m16 16 5 5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>'+
          '</form>'+
          '<div class="pf-header-actions">'+
            '<a class="pf-header-action account-link" href="login.html">Customer sign in</a>'+
            '<div class="pf-cart-wrap">'+
              '<button class="pf-header-action pf-cart-trigger" type="button" data-cart-toggle aria-expanded="false" aria-controls="pf-mini-cart">'+
                '<svg viewBox="0 0 24 24" width="19" height="19" fill="none" aria-hidden="true"><path d="M3.5 4.5h2l2.1 10.1a2 2 0 0 0 2 1.6h7.7a2 2 0 0 0 1.9-1.4l1.4-6.1H7" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/><circle cx="10" cy="19.5" r="1.3" fill="currentColor"/><circle cx="17" cy="19.5" r="1.3" fill="currentColor"/></svg>'+
                '<span class="pf-cart-label">Cart</span><span class="pf-cart-count" data-cart-count aria-label="0 items in cart">0</span>'+
                '<span class="pf-cart-header-subtotal" data-cart-header-subtotal>EGP 0</span>'+
              '</button>'+
              '<section class="pf-mini-cart-panel" id="pf-mini-cart" data-mini-cart aria-label="Mini cart" role="region" hidden>'+
                '<div class="pf-mini-cart-heading"><div><h2>Your cart</h2><p data-mini-cart-count>0 items</p></div><button class="pf-mini-cart-close" type="button" data-cart-close aria-label="Close mini cart">×</button></div>'+
                '<div class="pf-mini-cart-empty" data-mini-cart-empty><span class="pf-mini-cart-empty-icon" aria-hidden="true">🛒</span><strong>Your cart is empty</strong><p>Explore the catalogue and add something for your next session.</p><a class="pf-btn pf-btn--secondary pf-btn--small" href="products.html">Browse products</a></div>'+
                '<div class="pf-mini-cart-items" data-mini-cart-items hidden></div>'+
                '<div class="pf-mini-cart-footer"><div class="pf-mini-cart-subtotal"><span>Subtotal</span><strong data-mini-cart-subtotal>EGP 0</strong></div>'+
                  '<p>Review your items and confirm delivery and payment at checkout.</p>'+
                  '<div class="pf-mini-cart-footer-actions"><button class="pf-mini-cart-clear" type="button" data-cart-clear disabled>Clear cart</button><a class="pf-btn pf-btn--secondary pf-btn--small" href="products.html">Continue shopping</a><a class="pf-btn pf-btn--primary pf-btn--small" href="checkout.html">Proceed to checkout →</a></div>'+
                '</div>'+
              '</section>'+
            '</div>'+
            '<button class="pf-mobile-toggle" type="button" aria-expanded="false" aria-controls="pf-main-nav"><span aria-hidden="true">☰</span><span class="visually-hidden">Toggle navigation</span></button>'+
          '</div>'+
        '</div>'+
        '<div class="pf-nav-row" id="pf-main-nav"><nav class="container pf-nav" aria-label="Main navigation">'+navMarkup+          '<a class="pf-nav-orders" data-customer-orders href="/my-orders" hidden>My orders</a><button class="pf-nav-logout" type="button" data-pf-logout hidden>Log out</button></nav>'+
          '<div class="container pf-mobile-search"><form class="pf-search" role="search" aria-label="Search products" data-search-preview>'+
            '<label class="visually-hidden" for="mobile-header-search">Search products</label><input id="mobile-header-search" type="search" placeholder="Search sports and fitness products..." autocomplete="off" data-header-search>'+
            '<svg class="pf-search-icon" viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.8" stroke="currentColor" stroke-width="1.8"/><path d="m16 16 5 5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>'+
          '</form></div>'+
        '</div>'+
      '</header>';

    fetch('/api/auth/me', { credentials: 'same-origin', headers: { Accept: 'application/json' } })
      .then(response => response.ok ? response.json() : null)
      .then(payload => {
        if (!payload?.user) return;
        const customer = payload.user.role === 'Customer';
        const link = this.querySelector('.account-link');
        if (link) { link.href = customer ? '/account' : '/admin'; link.textContent = customer ? 'My account' : 'Admin'; }
        const navAccount = this.querySelector('.pf-nav a[aria-current="page"]');
        const accountNav = [...this.querySelectorAll('.pf-nav a')].find(a => a.getAttribute('href') === 'login.html');
        if (accountNav) { accountNav.href = customer ? '/account' : '/admin'; accountNav.textContent = customer ? 'My account' : 'Admin panel'; }
        if (link && !customer) link.textContent = 'Admin panel';
        const ordersLink = this.querySelector('[data-customer-orders]');
        if (ordersLink) ordersLink.hidden = !customer;
        const logoutButton = this.querySelector('[data-pf-logout]');
        if (logoutButton) logoutButton.hidden = false;
      }).catch(() => {});

    this.addEventListener('click', async event => {
      const logoutButton = event.target.closest('[data-pf-logout]');
      if (!logoutButton) return;
      logoutButton.disabled = true;
      logoutButton.textContent = 'Signing out…';
      try {
        const response = await fetch('/api/auth/logout', {
          method: 'POST',
          credentials: 'same-origin',
          headers: { Accept: 'application/json' }
        });
        const payload = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(payload.error || 'Sign out could not be completed.');
        window.location.replace('/index.html');
      } catch (error) {
        logoutButton.disabled = false;
        logoutButton.textContent = 'Log out';
        window.dispatchEvent(new CustomEvent('pf:toast', {
          detail: { title: 'Sign out failed', message: error.message, type: 'error' }
        }));
      }
    });

    const navToggle=this.querySelector(".pf-mobile-toggle");
    const nav=this.querySelector(".pf-nav-row");
    navToggle?.addEventListener("click",()=>{
      const isOpen=nav.classList.toggle("is-open");
      navToggle.setAttribute("aria-expanded",String(isOpen));
    });
    this.querySelectorAll("[data-search-preview]").forEach(form=>{
      const input=form.querySelector("[data-header-search]");
      input?.addEventListener("input",()=>window.dispatchEvent(new CustomEvent("pf:search-input",{detail:{query:input.value}})));
      form.addEventListener("submit",event=>{
        event.preventDefault();
        const query=input?.value.trim()||"";
        if(document.body.dataset.page==="shop") window.dispatchEvent(new CustomEvent("pf:search-input",{detail:{query}}));
        else window.location.href="products.html?q="+encodeURIComponent(query);
      });
    });
  }
}
customElements.define("pf-site-header",PFSiteHeader);
