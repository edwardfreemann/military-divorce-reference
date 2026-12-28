/* Resource directory: search, filter, copy citation. Runs entirely in the browser. */
(function () {
  var data = window.MDR_RESOURCES || [];
  var q = document.getElementById("rq");
  var kind = document.getElementById("rkind");
  var branch = document.getElementById("rbranch");
  var sort = document.getElementById("rsort");
  var chips = document.getElementById("rchips");
  var list = document.getElementById("rlist");
  var count = document.getElementById("rcount");
  var activeTag = null;

  var KIND_LABEL = { statute: "Statute", regulation: "Regulation", case: "Court decision", agency: "Agency page", form: "Form", guide: "Guide", help: "Get help", org: "Organization", tool: "Tool / data" };
  var BRANCH_LABEL = { all: "All services", army: "Army", navy: "Navy", usmc: "Marine Corps", usaf: "Air Force", ussf: "Space Force", uscg: "Coast Guard", reserve: "Guard / Reserve" };

  // Build tag chips from data.
  var tagCounts = {};
  data.forEach(function (r) { r.g.forEach(function (t) { tagCounts[t] = (tagCounts[t] || 0) + 1; }); });
  Object.keys(tagCounts).sort(function (a, b) { return tagCounts[b] - tagCounts[a] || a.localeCompare(b); }).forEach(function (t) {
    var b = document.createElement("button");
    b.type = "button"; b.className = "chip"; b.textContent = t + " (" + tagCounts[t] + ")"; b.dataset.tag = t;
    b.addEventListener("click", function () {
      activeTag = (activeTag === t) ? null : t;
      chips.querySelectorAll(".chip").forEach(function (c) { c.classList.toggle("on", c.dataset.tag === activeTag); });
      render();
    });
    chips.appendChild(b);
  });

  function norm(s) { return (s || "").toLowerCase().replace(/[§.,'’"()]/g, " ").replace(/\s+/g, " "); }
  function score(r, terms) {
    if (!terms.length) return 1;
    var hay = norm([r.t, r.o, r.d, r.c, r.g.join(" "), r.u].join(" "));
    var s = 0;
    for (var i = 0; i < terms.length; i++) {
      if (hay.indexOf(terms[i]) === -1) return 0;
      s += norm(r.t).indexOf(terms[i]) !== -1 ? 3 : 1;
    }
    return s;
  }
  function esc(s) { return s.replace(/&/g, "&amp;").replace(/</g, "&lt;"); }

  function render() {
    var terms = norm(q.value).split(" ").filter(Boolean);
    var k = kind.value, b = branch.value;
    var rows = [];
    data.forEach(function (r) {
      if (k && r.k !== k) return;
      if (b && r.b.indexOf(b) === -1 && r.b.indexOf("all") === -1) return;
      if (activeTag && r.g.indexOf(activeTag) === -1) return;
      var sc = score(r, terms);
      if (!sc) return;
      rows.push([sc, r]);
    });
    if (sort.value === "title") rows.sort(function (a, b) { return a[1].t.localeCompare(b[1].t); });
    else if (sort.value === "kind") rows.sort(function (a, b) { return a[1].k.localeCompare(b[1].k) || a[1].t.localeCompare(b[1].t); });
    else rows.sort(function (a, b) { return b[0] - a[0] || a[1].t.localeCompare(b[1].t); });

    count.textContent = rows.length + " of " + data.length + " sources" + (terms.length ? ' for "' + q.value.trim() + '"' : "") + (activeTag ? " tagged " + activeTag : "");
    list.innerHTML = rows.map(function (x) {
      var r = x[1];
      return '<li>' +
        '<div><div class="org">' + esc(r.o) + (r.b.indexOf("all") === -1 ? ' &middot; ' + r.b.map(function (z) { return BRANCH_LABEL[z] || z; }).join(", ") : '') + '</div>' +
        '<div class="tt"><a href="' + esc(r.u) + '" rel="noopener" target="_blank">' + esc(r.t) + '</a></div>' +
        '<div class="desc">' + esc(r.d) + '</div>' +
        '<div class="url">' + esc(r.u) + '</div>' +
        '<div class="meta">' + r.g.map(function (t) { return '<span>' + esc(t) + '</span>'; }).join("") + '</div>' +
        '<button type="button" class="cpy" data-cite="' + esc(r.c + ". " + r.t + ". " + r.o + ". " + r.u) + '">Copy citation</button></div>' +
        '<div class="type">' + (KIND_LABEL[r.k] || r.k) + '</div>' +
        '</li>';
    }).join("");
  }

  list.addEventListener("click", function (e) {
    var b = e.target.closest(".cpy");
    if (!b) return;
    var txt = b.getAttribute("data-cite");
    if (navigator.clipboard) navigator.clipboard.writeText(txt).then(function () { b.textContent = "Copied"; setTimeout(function () { b.textContent = "Copy citation"; }, 1500); });
  });

  [q, kind, branch, sort].forEach(function (x) { x.addEventListener("input", render); x.addEventListener("change", render); });

  // Deep link: resources.html?q=sbp  or  #tag=SBP
  var params = new URLSearchParams(location.search);
  if (params.get("q")) q.value = params.get("q");
  if (params.get("kind")) kind.value = params.get("kind");
  if (params.get("branch")) branch.value = params.get("branch");
  render();
})();
