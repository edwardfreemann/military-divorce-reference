/* Shared chrome: warning strip, masthead, nav, footer, acknowledgment modal.
   The acknowledgment re-prompts every ACK_MINUTES of use and on every new visit. */
(function () {
  var ACK_MINUTES = 20;                 // how often "I understand" is required
  var ACK_KEY = "mdr_ack_at";
  var REVISION = "Rev. 2026-12-28";     // bump when content is reviewed

  var pages = [
    ["index.html", "Start"],
    ["law.html", "The Law"],
    ["calculators.html", "Calculators"],
    ["benefits.html", "Benefits"],
    ["support.html", "Family Support"],
    ["checklist.html", "Checklists"],
    ["resources.html", "Resource Directory"],
    ["glossary.html", "Glossary"],
    ["about.html", "About / Corrections"]
  ];

  function here() {
    var p = location.pathname.split("/").pop();
    return p === "" ? "index.html" : p;
  }

  function el(tag, attrs, html) {
    var e = document.createElement(tag);
    if (attrs) for (var k in attrs) e.setAttribute(k, attrs[k]);
    if (html != null) e.innerHTML = html;
    return e;
  }

  /* ---- warning strip (sticky on every page) ---- */
  var strip = el("div", { class: "warnstrip", role: "region", "aria-label": "Important notice" },
    '<div class="in">' +
      '<span class="stamp">NOTICE</span>' +
      '<div><b>This is a resource page built from public information. It is not legal advice and nothing here is specific to your case.</b> ' +
      'Military divorce turns on state law, your service record, and facts we cannot see. Before you act on anything you read here, talk to your command, your installation legal assistance office (JAG), and a licensed attorney in the state where your case will be filed.</div>' +
      '<button type="button" id="mdr-reack">Read notice</button>' +
    '</div>');
  document.body.insertBefore(strip, document.body.firstChild);

  /* ---- masthead + nav ---- */
  var head = el("header", { class: "masthead" },
    '<div class="in">' +
      '<a class="brand" href="index.html"><span class="t">Military Divorce Reference</span>' +
      '<span class="s">Retired pay &middot; Survivor benefits &middot; Family support &middot; Public sources, cited</span></a>' +
      '<div class="rev">' + REVISION + '<br>Public-source compilation<br>Not affiliated with DoD, DFAS, or any service</div>' +
    '</div>');
  strip.insertAdjacentElement("afterend", head);

  var nav = el("nav", { class: "primary", "aria-label": "Site sections" });
  var navIn = el("div", { class: "in" });
  var cur = here();
  pages.forEach(function (p) {
    var a = el("a", { href: p[0] }, p[1]);
    if (p[0] === cur) a.setAttribute("aria-current", "page");
    navIn.appendChild(a);
  });
  nav.appendChild(navIn);
  head.insertAdjacentElement("afterend", nav);

  /* ---- footer ---- */
  var foot = el("footer", { class: "site" },
    '<div class="in">' +
      '<div><h4>Standing disclaimer</h4>' +
      '<p>Everything on this site was assembled from statutes, regulations, court opinions, and official agency pages that are available to the public. It is general information, not legal advice, and it is not a substitute for the advice of your command, your installation legal assistance office, or a licensed attorney in the state with jurisdiction over your case. Calculators are estimates for discussion only; DFAS, the courts, and your service make the real determinations. Laws, pay tables, and agency procedures change. Check the source.</p>' +
      '<p>' + REVISION + '. See <a href="about.html">About / Corrections</a> for how this site is maintained and how to report an error.</p></div>' +
      '<div><h4>Get real help</h4><ul>' +
      '<li><a href="https://legalassistance.law.af.mil/" rel="noopener">Armed Forces Legal Assistance locator</a></li>' +
      '<li><a href="https://www.militaryonesource.mil/" rel="noopener">Military OneSource (800-342-9647)</a></li>' +
      '<li><a href="https://www.dfas.mil/garnishment/" rel="noopener">DFAS Garnishment Law Directorate</a></li>' +
      '<li><a href="https://www.americanbar.org/groups/legal_services/milvets/aba_home_front/" rel="noopener">ABA Home Front</a></li>' +
      '<li>Domestic violence: 800-799-7233 (National DV Hotline)</li>' +
      '<li>Crisis: dial 988, then press 1 (Veterans/Military Crisis Line)</li>' +
      '</ul></div>' +
      '<div><h4>On this site</h4><ul id="mdr-footnav"></ul></div>' +
    '</div>');
  document.body.appendChild(foot);
  var fn = foot.querySelector("#mdr-footnav");
  pages.forEach(function (p) { fn.appendChild(el("li", null, '<a href="' + p[0] + '">' + p[1] + '</a>')); });

  /* ---- acknowledgment modal ---- */
  var mask = el("div", { class: "ackmask", role: "dialog", "aria-modal": "true", "aria-labelledby": "ack-title" },
    '<div class="ack">' +
      '<div class="hd">Read before continuing</div>' +
      '<div class="bd">' +
        '<h2 id="ack-title">This is a resource page, not legal advice.</h2>' +
        '<p>It was compiled from public sources: federal statutes, DoD and service regulations, DFAS guidance, and published court decisions. It is general information. It does not know your state, your orders, your decree, or your pay record.</p>' +
        '<ol>' +
          '<li><b>Talk to your command.</b> Your chain of command and your service&rsquo;s regulations control things like interim family support and administrative action.</li>' +
          '<li><b>Talk to your local JAG / legal assistance office.</b> It is free for eligible service members, retirees, and family members. Each spouse should see a different attorney.</li>' +
          '<li><b>Talk to a licensed attorney in the state where the case is filed.</b> Division of retired pay, custody, and support are decided under state law by a state judge.</li>' +
        '</ol>' +
        '<p>Calculators here are estimates built from public formulas. Only DFAS, the court, and your service can tell you the actual figures for your situation.</p>' +
      '</div>' +
      '<div class="ft"><span class="small">You will be asked to confirm this again periodically while you use the site.</span>' +
      '<button type="button" class="btn" id="mdr-ack-btn">I understand</button></div>' +
    '</div>');
  document.body.appendChild(mask);

  function ackAge() {
    var t = parseInt(localStorage.getItem(ACK_KEY) || "0", 10);
    return t ? (Date.now() - t) / 60000 : Infinity;
  }
  function showAck() {
    mask.classList.add("show");
    document.body.classList.add("locked");
    setTimeout(function () { document.getElementById("mdr-ack-btn").focus(); }, 30);
  }
  function hideAck() {
    mask.classList.remove("show");
    document.body.classList.remove("locked");
  }
  document.getElementById("mdr-ack-btn").addEventListener("click", function () {
    localStorage.setItem(ACK_KEY, String(Date.now()));
    hideAck();
  });
  document.getElementById("mdr-reack").addEventListener("click", showAck);

  // New visit (this tab) or stale acknowledgment: prompt.
  if (!sessionStorage.getItem("mdr_seen") || ackAge() > ACK_MINUTES) showAck();
  sessionStorage.setItem("mdr_seen", "1");

  // Re-prompt while the page is open.
  setInterval(function () { if (ackAge() > ACK_MINUTES) showAck(); }, 60000);

  // Calculators call this before showing results.
  window.mdrRequireAck = function () {
    if (ackAge() > ACK_MINUTES) { showAck(); return false; }
    return true;
  };

  // Mark external links.
  document.querySelectorAll('a[href^="http"]').forEach(function (a) {
    a.setAttribute("rel", "noopener");
    a.setAttribute("target", "_blank");
  });
})();
