/* Calculators. Every formula here is taken from a public source named in the
   footer of its calculator. These are estimates for discussion with counsel.
   Inputs are not sent anywhere; everything runs in the browser. */
(function () {
  "use strict";

  function $(id) { return document.getElementById(id); }
  function num(id, d) { var v = parseFloat($(id).value); return isNaN(v) ? (d || 0) : v; }
  function money(n) { return (n < 0 ? "-" : "") + "$" + Math.abs(n).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function pct(n, d) { return (n * 100).toFixed(d == null ? 2 : d) + "%"; }
  function date(id) { var v = $(id).value; return v ? new Date(v + "T00:00:00") : null; }
  function yearsBetween(a, b) { return (b - a) / (365.25 * 24 * 3600 * 1000); }
  function fmtDate(d) { return d.toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" }); }
  function addMonths(d, m) { var x = new Date(d); x.setMonth(x.getMonth() + m); return x; }
  function addDays(d, n) { var x = new Date(d); x.setDate(x.getDate() + n); return x; }
  function out(id, html) { if (!window.mdrRequireAck || window.mdrRequireAck()) $(id).innerHTML = html; }
  function clear(ids, outId) { ids.forEach(function (i) { $(i).value = ""; }); $(outId).innerHTML = '<span class="muted">Cleared.</span>'; }

  /* Historical retiree COLA (percent, effective 1 Dec of prior year, paid in the year shown).
     Source: DFAS / SSA annual COLA announcements. Verify before relying on it. */
  var COLA = { 2015: 1.7, 2016: 0.0, 2017: 0.3, 2018: 2.0, 2019: 2.8, 2020: 1.6, 2021: 1.3, 2022: 5.9, 2023: 8.7, 2024: 3.2, 2025: 2.5, 2026: 2.8 };

  /* -------------------------------------------------------------
     1. Retired pay estimator (what is the pot?)
     Final Pay / High-36: 2.5% x YOS. BRS: 2.0% x YOS. REDUX: 2.5% x YOS minus 1% per year under 30.
     10 U.S.C. 1401, 1409, 1407.  Cap 75% (100% with >30 yrs after NDAA 2007 for High-36/Final Pay).
  ------------------------------------------------------------- */
  window.calcRetPay = function () {
    var plan = $("rp-plan").value;
    var yos = num("rp-yos");
    var base = num("rp-base");  // monthly High-36 average (or final basic pay)
    if (!yos || !base) return out("rp-out", '<span class="bad">Enter years of service and the monthly pay figure.</span>');
    var mult, note = "";
    if (plan === "brs") { mult = 0.02 * yos; }
    else if (plan === "redux") {
      mult = 0.025 * yos - Math.max(0, 30 - yos) * 0.01;
      note = "REDUX also reduces COLA to CPI&minus;1% and has a one-time catch-up at age 62.";
    }
    else { mult = 0.025 * yos; }
    if (mult > 1) mult = 1;  // retired pay cannot exceed the pay base
    var gross = base * mult;
    out("rp-out",
      '<div class="label">Estimated gross monthly retired pay</div>' +
      '<div class="big">' + money(gross) + '</div>' +
      '<table><tr><td>Multiplier</td><td>' + pct(mult, 1) + ' (' + yos + ' yrs)</td></tr>' +
      '<tr><td>Pay base used</td><td>' + money(base) + ' / mo</td></tr>' +
      '<tr><td>Annual</td><td>' + money(gross * 12) + '</td></tr></table>' +
      '<p class="muted">This is <i>gross</i> retired pay. The divisible figure under USFSPA is <i>disposable</i> retired pay (see calculator 5). ' + note + '</p>');
  };

  /* -------------------------------------------------------------
     2. Marital fraction ("time rule") for members ALREADY RETIRED at divorce,
        or for states applying the coverture fraction.
        Spouse share = award% x (months married during service / total months creditable service)
  ------------------------------------------------------------- */
  window.calcTimeRule = function () {
    var mOverlap = num("tr-overlap");
    var mTotal = num("tr-total");
    var award = num("tr-award", 50) / 100;
    var drp = num("tr-drp");
    if (!mOverlap || !mTotal) return out("tr-out", '<span class="bad">Enter overlap months and total creditable months.</span>');
    if (mOverlap > mTotal) return out("tr-out", '<span class="bad">Overlap months cannot exceed total creditable service months.</span>');
    var frac = mOverlap / mTotal;
    var share = award * frac;
    var html =
      '<div class="label">Marital fraction</div><div class="big">' + pct(frac) + '</div>' +
      '<table><tr><td>Formula</td><td>' + mOverlap + ' &divide; ' + mTotal + ' months</td></tr>' +
      '<tr><td>Former spouse share of disposable retired pay</td><td><b>' + pct(share) + '</b> (' + (award * 100) + '% &times; ' + pct(frac) + ')</td></tr>';
    if (drp) html += '<tr><td>Applied to ' + money(drp) + ' disposable retired pay</td><td><b>' + money(drp * share) + '</b> / mo to former spouse; ' + money(drp * (1 - share)) + ' retained</td></tr>';
    html += '</table>';
    if (share > 0.5) html += '<p class="bad">DFAS cannot pay a former spouse more than 50% of disposable retired pay by direct payment under &sect;1408 (65% combined cap when child support or alimony garnishment is also in place). The court can award more; the excess would have to be paid directly by the member.</p>';
    html += '<p class="muted">Use this for a member who was already retired when the decree was entered, or where a court is dividing pay the way state law directs. For divorces after 23 Dec 2016 involving a member still serving, DFAS applies the frozen benefit rule instead (calculator 3).</p>';
    out("tr-out", html);
  };

  /* -------------------------------------------------------------
     3. Frozen benefit rule (NDAA FY2017 sec. 641; 10 U.S.C. 1408(a)(4)(B))
        For decrees after 23 Dec 2016 when member not yet retired:
        disposable retired pay for division = pay member would have received if
        retired on date of decree (rank + YOS at decree, High-36 at decree),
        increased by retiree COLAs from decree date to actual retirement.
  ------------------------------------------------------------- */
  window.calcFrozen = function () {
    var high36 = num("fb-high36");
    var yos = num("fb-yos");
    var plan = $("fb-plan").value;
    var award = num("fb-award", 50) / 100;
    var y0 = parseInt($("fb-y0").value, 10);
    var y1 = parseInt($("fb-y1").value, 10);
    var assumed = num("fb-cola", 2.5) / 100;
    var fracMode = $("fb-fracmode").value;
    var overlap = num("fb-overlap");
    if (!high36 || !yos) return out("fb-out", '<span class="bad">Enter the High-36 average at divorce and years of creditable service at divorce.</span>');
    var mult = (plan === "brs" ? 0.02 : 0.025) * yos;
    var hypo = high36 * mult;
    // COLA growth from decree year to retirement year
    var g = 1, rows = [], y;
    if (y1 > y0) {
      for (y = y0 + 1; y <= y1; y++) {
        var c = (COLA[y] != null) ? COLA[y] / 100 : assumed;
        g *= (1 + c);
        rows.push("<tr><td>" + y + "</td><td>" + (c * 100).toFixed(1) + "%" + (COLA[y] == null ? " (assumed)" : "") + "</td></tr>");
      }
    }
    var frozenDRP = hypo * g;
    var share = award;
    var fracNote = "";
    if (fracMode === "frac" && overlap) {
      var mTot = yos * 12;
      var frac = Math.min(1, overlap / mTot);
      share = award * frac;
      fracNote = "<tr><td>Marital fraction applied</td><td>" + overlap + " &divide; " + Math.round(mTot) + " months = " + pct(frac) + "</td></tr>";
    }
    var toSpouse = frozenDRP * share;
    var html =
      '<div class="label">Hypothetical retired pay at date of divorce</div><div class="big">' + money(hypo) + ' / mo</div>' +
      '<table><tr><td>Multiplier</td><td>' + pct(mult, 1) + ' (' + yos + ' yrs &times; ' + (plan === "brs" ? "2.0" : "2.5") + '%)</td></tr>' +
      '<tr><td>COLA growth, ' + y0 + ' &rarr; ' + y1 + '</td><td>&times; ' + g.toFixed(4) + '</td></tr>' +
      '<tr><td><b>Frozen disposable retired pay (before deductions)</b></td><td><b>' + money(frozenDRP) + ' / mo</b></td></tr>' +
      fracNote +
      '<tr><td>Former spouse share (' + pct(share, 2) + ')</td><td><b>' + money(toSpouse) + ' / mo</b></td></tr></table>';
    if (rows.length) html += '<details><summary class="muted">COLA factors used</summary><table>' + rows.join("") + '</table></details>';
    html += '<p class="muted">The member&rsquo;s actual retired pay will usually be higher because of promotions and additional years after the divorce. Under the frozen benefit rule the former spouse&rsquo;s share is computed on the hypothetical figure, not the actual one. VA waiver, SBP premium and other &sect;1408(a)(4) deductions still reduce the divisible amount.</p>';
    out("fb-out", html);
  };

  /* -------------------------------------------------------------
     4. 10/10 direct-pay test and 20/20/20 - 20/20/15 benefits test
  ------------------------------------------------------------- */
  window.calcOverlap = function () {
    var m = date("ov-marry"), d = date("ov-divorce"), s = date("ov-svc-start"), e = date("ov-svc-end");
    if (!m || !d || !s) return out("ov-out", '<span class="bad">Enter marriage date, divorce (decree) date, and service entry date.</span>');
    if (!e) e = d; // still serving: service runs at least through divorce
    if (d < m) return out("ov-out", '<span class="bad">Divorce date is before marriage date.</span>');
    var marriage = yearsBetween(m, d);
    var service = yearsBetween(s, e);
    var oStart = m > s ? m : s;
    var oEnd = d < e ? d : e;
    var overlap = Math.max(0, yearsBetween(oStart, oEnd));
    function yn(b) { return b ? '<span class="good">Yes</span>' : '<span class="bad">No</span>'; }
    var ten = marriage >= 10 && overlap >= 10;
    var t202020 = marriage >= 20 && service >= 20 && overlap >= 20;
    var t202015 = marriage >= 20 && service >= 20 && overlap >= 15 && !t202020;
    var html =
      '<table><tr><th>Measure</th><th>Years</th></tr>' +
      '<tr><td>Marriage (to decree)</td><td>' + marriage.toFixed(2) + '</td></tr>' +
      '<tr><td>Creditable service (as entered)</td><td>' + service.toFixed(2) + '</td></tr>' +
      '<tr><td>Overlap of marriage and service</td><td><b>' + overlap.toFixed(2) + '</b></td></tr></table>' +
      '<table><tr><th>Test</th><th>Result</th><th>What it means</th></tr>' +
      '<tr><td>10/10 (&sect;1408(d)(2))</td><td>' + yn(ten) + '</td><td>' + (ten ? 'DFAS can pay the former spouse&rsquo;s court-ordered share directly.' : 'DFAS will not pay the former spouse directly; the member pays any awarded share. The court can still divide the pay.') + '</td></tr>' +
      '<tr><td>20/20/20</td><td>' + yn(t202020) + '</td><td>' + (t202020 ? 'Former spouse keeps full commissary, exchange, and TRICARE eligibility in their own right while unremarried and not covered by an employer plan.' : 'Not met.') + '</td></tr>' +
      '<tr><td>20/20/15</td><td>' + yn(t202015) + '</td><td>' + (t202015 ? 'One year of transitional TRICARE after the decree (if decree after 28 Sep 1988), then CHCBP by purchase. No commissary/exchange.' : (t202020 ? 'Superseded by 20/20/20.' : 'Not met.')) + '</td></tr></table>' +
      '<p class="muted">Service time is measured in <i>creditable</i> service; broken service, academy time, and some Reserve time count differently. DEERS and the service verify these dates, not this page. If the 20/20/15 test fails only narrowly, look at CHCBP (benefits page).</p>';
    out("ov-out", html);
  };

  /* -------------------------------------------------------------
     5. Disposable retired pay (10 U.S.C. 1408(a)(4))
        Gross - (amounts owed to U.S.) - (forfeitures by court-martial)
              - (VA waiver) - (Ch.61 disability portion) - (SBP premium for THIS former spouse)
  ------------------------------------------------------------- */
  window.calcDRP = function () {
    var gross = num("drp-gross");
    var va = num("drp-va");
    var sbp = num("drp-sbp");
    var ch61 = num("drp-ch61");
    var debts = num("drp-debt");
    var award = num("drp-award", 50) / 100;
    var garn = num("drp-garn");
    if (!gross) return out("drp-out", '<span class="bad">Enter gross monthly retired pay.</span>');
    var drp = Math.max(0, gross - va - sbp - ch61 - debts);
    var share = drp * award;
    var cap50 = drp * 0.5, cap65 = drp * 0.65;
    var html =
      '<div class="label">Disposable retired pay</div><div class="big">' + money(drp) + ' / mo</div>' +
      '<table><tr><td>Gross retired pay</td><td>' + money(gross) + '</td></tr>' +
      (va ? '<tr><td>&minus; VA disability waiver</td><td>' + money(-va) + '</td></tr>' : '') +
      (ch61 ? '<tr><td>&minus; Ch. 61 disability-based portion</td><td>' + money(-ch61) + '</td></tr>' : '') +
      (sbp ? '<tr><td>&minus; SBP premium (for this former spouse)</td><td>' + money(-sbp) + '</td></tr>' : '') +
      (debts ? '<tr><td>&minus; Amounts owed to U.S. / forfeitures</td><td>' + money(-debts) + '</td></tr>' : '') +
      '<tr><td>Court award, ' + (award * 100) + '% of DRP</td><td><b>' + money(share) + '</b></td></tr>' +
      '<tr><td>Max DFAS direct payment (50%)</td><td>' + money(cap50) + '</td></tr>' +
      (garn ? '<tr><td>With ' + money(garn) + ' support garnishment (65% combined cap)</td><td>' + money(Math.min(share + garn, cap65)) + ' total; ' + (share + garn > cap65 ? '<span class="bad">cap reached</span>' : 'within cap') + '</td></tr>' : '') +
      '</table>';
    if (share > cap50) html += '<p class="bad">Award exceeds the 50% direct-pay ceiling. DFAS would pay ' + money(cap50) + '; the remaining ' + money(share - cap50) + ' is a matter between the parties under the decree.</p>';
    if (va) html += '<p class="muted">Because of <i>Mansell</i> (1989) and <i>Howell</i> (2017), the VA-waived amount is not divisible and a state court may not order the member to reimburse the former spouse for the reduction. Some decrees address this with indemnification clauses; whether they are enforceable after <i>Howell</i> is a question for counsel.</p>';
    out("drp-out", html);
  };

  /* -------------------------------------------------------------
     6. Survivor Benefit Plan - former spouse coverage
        Premium: 6.5% of base amount (spouse/former spouse). Annuity: 55% of base amount.
        Base amount: $300 minimum to full gross retired pay. 10 U.S.C. 1447-1455.
        Paid-up after 360 premium months AND age 70.
  ------------------------------------------------------------- */
  window.calcSBP = function () {
    var base = num("sbp-base");
    var gross = num("sbp-gross");
    if (!base && gross) base = gross;
    if (!base) return out("sbp-out", '<span class="bad">Enter a base amount (or gross retired pay for full coverage).</span>');
    if (gross && base > gross) return out("sbp-out", '<span class="bad">Base amount cannot exceed gross retired pay.</span>');
    if (base < 300) return out("sbp-out", '<span class="bad">Statutory minimum base amount is $300.</span>');
    var prem = base * 0.065;
    var ann = base * 0.55;
    var who = $("sbp-payer").value;
    var html =
      '<div class="label">Monthly premium (deducted from retired pay)</div><div class="big">' + money(prem) + '</div>' +
      '<table><tr><td>Base amount elected</td><td>' + money(base) + '</td></tr>' +
      '<tr><td>Annuity to former spouse on member&rsquo;s death (55%)</td><td><b>' + money(ann) + ' / mo</b> (COLA-adjusted thereafter)</td></tr>' +
      '<tr><td>Annual premium</td><td>' + money(prem * 12) + '</td></tr>' +
      (gross ? '<tr><td>Premium as % of gross retired pay</td><td>' + pct(prem / gross) + '</td></tr>' : '') +
      '</table>';
    if (who === "spouse") html += '<p class="muted">You selected &ldquo;former spouse bears the cost.&rdquo; DFAS always deducts the premium from the member&rsquo;s retired pay before computing disposable retired pay. If the former spouse is to bear it, the decree usually reduces their percentage or the member is credited some other way. Because the premium comes off before the division, the former spouse already pays their percentage share of it in effect.</p>';
    html += '<p class="muted">Only one SBP spouse-category beneficiary is possible at a time; electing former-spouse coverage removes a current or future spouse unless the former spouse is later removed by court order or death. Deadlines: member election within <b>1 year</b> of the decree (DD 2656-1); former spouse &ldquo;deemed election&rdquo; request to DFAS within <b>1 year</b> of the court order requiring coverage (DD 2656-10). Missing both deadlines is the single most common irreversible mistake in military divorce.</p>';
    out("sbp-out", html);
  };

  /* -------------------------------------------------------------
     7. Thrift Savings Plan division estimate (5 U.S.C. 8435(c); 5 C.F.R. part 1653)
  ------------------------------------------------------------- */
  window.calcTSP = function () {
    var bal = num("tsp-bal");
    var mode = $("tsp-mode").value;
    var val = num("tsp-val");
    var loan = num("tsp-loan");
    if (!bal) return out("tsp-out", '<span class="bad">Enter the TSP balance as of the valuation date.</span>');
    var eff = bal + (($("tsp-loanin").value === "yes") ? loan : 0);
    var share = mode === "pct" ? eff * val / 100 : val;
    var html =
      '<div class="label">Estimated payee share</div><div class="big">' + money(share) + '</div>' +
      '<table><tr><td>Balance used</td><td>' + money(eff) + (loan ? ' (' + ($("tsp-loanin").value === "yes" ? 'includes' : 'excludes') + ' ' + money(loan) + ' outstanding loan)' : '') + '</td></tr>' +
      '<tr><td>Award</td><td>' + (mode === "pct" ? val + '% of account' : 'fixed ' + money(val)) + '</td></tr>' +
      '<tr><td>Remaining to participant</td><td>' + money(eff - share) + '</td></tr></table>' +
      '<p class="muted">TSP is divided by a Retirement Benefits Court Order (RBCO) sent to the TSP, not by DFAS and not by a QDRO form. A percentage award is adjusted for gains and losses from the valuation date to the payment date unless the order says otherwise; a fixed-dollar award is not. The TSP pays the former spouse&rsquo;s share as a lump sum (taxable unless rolled over) within about 60 days of approving the order. Tax-exempt combat-zone contributions and Roth balances are divided proportionally.</p>';
    out("tsp-out", html);
  };

  /* -------------------------------------------------------------
     8. Interim family support by service (pre-decree, no court order)
        Army AR 608-99: BAH RC/T (with-dependents) at member's grade, prorated by supported family members.
        Navy MILPERSMAN 1754-030: fractions of gross pay (base pay + BAH/OHA).
        Marine Corps MCO P5800.16A Vol.15 (LEGADMINMAN): per-dependent minimums capped at 1/3 of gross pay; use order's table.
        Air Force / Space Force DAFI 36-2906: no formula; adequate support, commander judgment.
        Coast Guard COMDTINST M1000.6: fixed amounts by family size (see order).
  ------------------------------------------------------------- */
  window.calcSupport = function () {
    var svc = $("sp-svc").value;
    var gross = num("sp-gross");     // Navy: base pay + BAH (or OHA)
    var bahRCT = num("sp-bah");      // Army: BAH RC/T with-dep rate for grade
    var fam = parseInt($("sp-fam").value, 10) || 1;
    var cfg = $("sp-config").value; // navy: spouse_only, spouse_1, spouse_2, child1, child2, child3
    var html = "";
    if (svc === "army") {
      if (!bahRCT) return out("sp-out", '<span class="bad">Enter the BAH RC/T with-dependents rate for the member&rsquo;s grade (DFAS/DTMO table).</span>');
      var per = bahRCT / fam;
      html = '<div class="label">AR 608-99 interim minimum (no agreement, no court order)</div>' +
        '<div class="big">' + money(bahRCT) + ' / mo total</div>' +
        '<table><tr><td>Supported family members</td><td>' + fam + '</td></tr><tr><td>Pro-rata share per family member</td><td>' + money(per) + '</td></tr></table>' +
        '<p class="muted">AR 608-99 uses the BAH RC/T (&ldquo;Reserve Component / Transit&rdquo;) with-dependents rate for the soldier&rsquo;s grade, divided equally among supported family members, when the family does not live in government quarters. If the spouse lives in government quarters or the soldier pays the mortgage/rent on the family home, the regulation adjusts or offsets the amount. Commanders can release the soldier from the obligation in limited circumstances listed in the regulation (e.g., spouse&rsquo;s income substantially exceeds the soldier&rsquo;s, spouse in on-post quarters, etc.). A written agreement or court order replaces this interim figure.</p>';
    } else if (svc === "navy") {
      if (!gross) return out("sp-out", '<span class="bad">Enter gross pay: basic pay + BAH (or OHA) with dependents.</span>');
      var frac = { spouse_only: 1 / 3, spouse_1: 1 / 2, spouse_2: 3 / 5, child1: 1 / 6, child2: 1 / 4, child3: 1 / 3 }[cfg];
      var lbl = { spouse_only: "Spouse only", spouse_1: "Spouse and one minor child", spouse_2: "Spouse and two or more children", child1: "One child (no spouse support)", child2: "Two children", child3: "Three or more children" }[cfg];
      html = '<div class="label">MILPERSMAN 1754-030 interim guideline</div>' +
        '<div class="big">' + money(gross * frac) + ' / mo</div>' +
        '<table><tr><td>Configuration</td><td>' + lbl + '</td></tr><tr><td>Fraction of gross pay</td><td>' + (frac === 1 / 3 ? "1/3" : frac === 1 / 2 ? "1/2" : frac === 3 / 5 ? "3/5" : frac === 1 / 6 ? "1/6" : "1/4") + '</td></tr><tr><td>Gross pay entered</td><td>' + money(gross) + '</td></tr></table>' +
        '<p class="muted">Navy &ldquo;gross pay&rdquo; for this purpose is basic pay plus BAH (or OHA) with dependents, before taxes and allotments. The guideline governs only when there is no written agreement or court order. Commanding officers apply it; it is not a child-support determination by a court.</p>';
    } else if (svc === "usmc") {
      if (!gross) return out("sp-out", '<span class="bad">Enter gross pay (basic pay + BAH/OHA) so the 1/3 cap can be shown.</span>');
      html = '<div class="label">MCO P5800.16A, Vol. 15 (LEGADMINMAN) framework</div>' +
        '<div class="big">Cap: ' + money(gross / 3) + ' / mo</div>' +
        '<p>The Marine Corps sets fixed <b>minimum monthly amounts per supported family member</b> that depend on how many family members are supported and whether they live in government quarters. The total is capped at <b>one-third of the Marine&rsquo;s gross military pay</b>. The dollar table changes when the order is updated, so this page does not reproduce it. Pull the current table from the order (linked below) and compare the total for ' + fam + ' supported family member' + (fam > 1 ? 's' : '') + ' against the cap shown here.</p>' +
        '<p class="muted">Deviations require written approval at the level the order specifies. A court order or written agreement controls over the table.</p>';
    } else if (svc === "usaf") {
      html = '<div class="label">DAFI 36-2906 (Air Force / Space Force)</div>' +
        '<p>The Air Force and Space Force do <b>not</b> publish a dollar formula. Members must provide &ldquo;adequate financial support&rdquo; and comply with court orders and written agreements. Where none exists, the commander decides what is adequate on the facts, and the regulation gives the member a short window to respond to a complaint before administrative action. Use the Army or Navy figure as a discussion reference only; it has no force in the Air Force.</p>';
    } else if (svc === "uscg") {
      html = '<div class="label">COMDTINST M1000.6 (Coast Guard), support of dependents</div>' +
        '<p>The Coast Guard publishes fixed monthly amounts by number of supported dependents (spouse only, spouse plus children, children only) rather than a percentage. The figures are set by the manual and revised occasionally, so this page does not restate them. Pull the current chapter from the link below and compare to any court order or agreement, which controls.</p>';
    }
    out("sp-out", html);
  };

  /* -------------------------------------------------------------
     9. Key deadline tracker
  ------------------------------------------------------------- */
  window.calcDeadlines = function () {
    var d = date("dl-decree");
    var served = date("dl-served");
    if (!d) return out("dl-out", '<span class="bad">Enter the decree (or SBP court order) date.</span>');
    var rows = [
      ["SBP: member&rsquo;s former-spouse election (DD 2656-1) due", addMonths(d, 12), "10 U.S.C. 1448(b)(3)(A)"],
      ["SBP: former spouse&rsquo;s deemed-election request (DD 2656-10) due", addMonths(d, 12), "10 U.S.C. 1450(f)(3)"],
      ["Transitional TRICARE (20/20/15) ends", addMonths(d, 12), "10 U.S.C. 1072(2)(G)"],
      ["CHCBP enrollment window closes (60 days after loss of TRICARE)", addDays(d, 60), "10 U.S.C. 1078a; 32 C.F.R. 199.20 (verify start date with DEERS)"],
      ["DFAS begins direct payments no later than 90 days after receiving a complete application", addDays(d, 90), "Counted from DFAS receipt of DD 2293 package, not the decree date"],
      ["Update DEERS / return or renew ID cards", d, "Former spouse&rsquo;s ID is invalid the day of the decree unless 20/20/20 or 20/20/15"]
    ];
    if (served) rows.unshift(["SCRA: minimum 90-day stay if properly requested by a service member", addDays(served, 90), "50 U.S.C. 3932 (court may extend)"]);
    var html = '<table><tr><th>Item</th><th>Date</th><th>Authority / note</th></tr>';
    rows.forEach(function (r) { html += '<tr><td>' + r[0] + '</td><td><b>' + fmtDate(r[1]) + '</b></td><td class="muted">' + r[2] + '</td></tr>'; });
    html += '</table><p class="muted">Dates are computed mechanically from the date you entered. Statutory deadlines are strict; confirm each one with counsel and DFAS. State deadlines (appeal, motion to amend, QDRO/RBCO submission) are not included because they vary by state.</p>';
    out("dl-out", html);
  };

  /* -------------------------------------------------------------
     10. Reserve / Guard retirement points to equivalent years
         Equivalent years = total points / 360.  Retired pay = High-36 x 2.5% (or 2.0% BRS) x equivalent years.
  ------------------------------------------------------------- */
  window.calcReserve = function () {
    var pts = num("rc-points");
    var high36 = num("rc-high36");
    var plan = $("rc-plan").value;
    if (!pts) return out("rc-out", '<span class="bad">Enter total creditable retirement points.</span>');
    var eq = pts / 360;
    var mult = (plan === "brs" ? 0.02 : 0.025) * eq;
    var html = '<div class="label">Equivalent years of active service</div><div class="big">' + eq.toFixed(2) + ' yrs</div>' +
      '<table><tr><td>Multiplier</td><td>' + pct(mult, 2) + '</td></tr>' +
      (high36 ? '<tr><td>Est. gross retired pay at age 60 (or reduced age)</td><td><b>' + money(high36 * mult) + ' / mo</b></td></tr>' : '') +
      '</table>' +
      '<p class="muted">Reserve retired pay generally begins at age 60, reduced by 90 days for each aggregate 90-day period of qualifying active duty served after 28 Jan 2008 (10 U.S.C. 12731(f)). For division, state courts often use a <i>points</i> fraction (points earned during marriage &divide; total points) rather than a months fraction. The frozen benefit rule also applies to Reserve members divorced after 23 Dec 2016 while still serving.</p>';
    out("rc-out", html);
  };

  /* -------------------------------------------------------------
     11. BAH differential (how much of the housing allowance is "for" dependents)
  ------------------------------------------------------------- */
  window.calcBAH = function () {
    var w = num("bah-with"), wo = num("bah-without");
    if (!w || !wo) return out("bah-out", '<span class="bad">Enter both BAH rates for the duty station ZIP and grade.</span>');
    var diff = w - wo;
    out("bah-out",
      '<div class="label">With-dependents differential</div><div class="big">' + money(diff) + ' / mo</div>' +
      '<p class="muted">The member draws BAH with dependents while legally obligated to support a spouse or child, even after separation, as long as the member actually pays adequate support. Drawing with-dependents BAH without providing support is a fraud issue under service regulations. After the divorce, with-dependents BAH continues only if the member retains custody or pays child support (rules differ by service and custody arrangement; see the DoD FMR Vol. 7A, ch. 26). This differential is frequently cited in interim support discussions but it is not itself a support formula.</p>');
  };

  /* Clear helpers */
  window.mdrClear = clear;
})();
